import path from 'node:path';
import type { ProgramNode } from './ast-lite/index.ts';

import { loadResolvedConfig } from './config/index.ts';
import {
    assignModuleIds,
    generateChunkCode,
    generateMainCode,
} from './generate-runtime.ts';
import {
    type BuildDependencyTreeResult,
    buildDependencyTree,
    type Chunk,
    type DependencyEntry,
} from './graph/index.ts';

import {
    cleanOutputDir,
    clearCssDependencyRuntimeSource,
    collectOutputFiles,
    compressOutputFiles,
    writeJsFile,
    writeLinkedHtmlFile,
    writeMergedCssBundle,
} from './output/index.ts';
import { BundlerPerformanceCollector } from './performance-collector.ts';
import { CompilerSession } from './transpile/compiler.ts';
import { type TranspilationResult, transpile } from './transpile/index.ts';
import {
    buildWatchedFilePaths,
    copyPublicAssetsToOutput,
} from './utils/index.ts';

export type BundlerMode = 'production' | 'dev';
export type BundlerTarget = 'es6' | 'es2020' | 'es2022';

export interface BundlerConfig {
    entry: string;
    outputDir: string;
    mode?: BundlerMode;
    target?: BundlerTarget;
    env?: Record<string, string | undefined>;
    cacheDir?: string;
    /**
     * The smallest lazy file worth its own request (default 8 KiB). Small
     * chunks left over after merging move into the file that imports them.
     * `0` turns that move off, and merging too unless `mergeChunkBytes` is set.
     */
    minChunkBytes?: number;
    /**
     * Lazy chunks under this size are merged, in order, until each merged
     * chunk reaches it. Values below `minChunkBytes` act as `minChunkBytes`.
     */
    mergeChunkBytes?: number;
    inlineAssets?: string[];
    transforms?: Transform[];
}

export interface RuntimeOptions {
    entryPath: string;
}

export type ModuleTransformMetadata = Record<string, unknown>;

export interface ModuleTransformModuleRequest {
    phase: 'module';
    /** The build's mode, so a transform can keep dev-only code out of production. */
    mode: BundlerMode;
    path: string;
    program: ProgramNode;
    metadata: ModuleTransformMetadata;
}

export interface PostModuleTransformRequest {
    dependencies: DependencyEntry[];
}

export type ModuleTransform = (
    request: ModuleTransformModuleRequest,
) => ProgramNode | Promise<ProgramNode>;

export type PostModuleTransform = (
    request: PostModuleTransformRequest,
) => void | Promise<void>;

export interface Transform {
    version: string;
    moduleTransform?: ModuleTransform;
    postModuleTransform?: PostModuleTransform;
}

interface RunBundlerOptions {
    cwd?: string;
    configFileName?: string;
    configOverrides?: Partial<BundlerConfig>;
    performance: BundlerPerformanceCollector;
    compiler?: CompilerSession;
}

export interface MainBundlerOptions {
    cwd?: string;
    configFileName?: string;
    configOverrides?: Partial<BundlerConfig>;
}

export interface RunBundlerResult {
    config: BundlerConfig;
    outputPath: string;
    outputCode: string;
    chunkOutputPaths: string[];
    cssOutputPaths: string[];
    compressedOutputPaths: string[];
    watchedFilePaths: string[];
}

export type {
    ProcessedCssFile,
    ProcessedFileResult,
    ProcessedJsFile,
} from './processed-file-result.ts';

function isCssDependency(
    entry: DependencyEntry,
): entry is DependencyEntry & { type: 'css' } {
    return entry.type === 'css';
}

/**
 * Bundler main entry point. This function loads the configuration, builds the dependency tree, and generates the bundled output.
 */
export async function runBundler(
    options: RunBundlerOptions,
): Promise<RunBundlerResult> {
    options.performance.startBundle();
    const bundleStartTime = performance.now();

    const cwd = path.resolve(options.cwd ?? process.cwd());
    const resolvedConfig = await loadResolvedConfig(
        cwd,
        options.configFileName,
        options.configOverrides,
    );

    const entryPath = path.resolve(cwd, resolvedConfig.entry);
    const outputDirPath = path.resolve(cwd, resolvedConfig.outputDir);

    await cleanOutputDir(outputDirPath);
    const publicAssets = await copyPublicAssetsToOutput(
        entryPath,
        outputDirPath,
    );

    const compiler = options.compiler ?? new CompilerSession(cwd);
    let transpilationResult: TranspilationResult;
    let dependencyTree: BuildDependencyTreeResult;
    try {
        const transpileStartTime = performance.now();
        transpilationResult = await transpile(
            cwd,
            entryPath,
            resolvedConfig.cacheDir,
            resolvedConfig.target,
            resolvedConfig.mode,
            compiler,
        );
        options.performance.add(
            'transpile',
            'TypeScript API transpile',
            performance.now() - transpileStartTime,
        );

        dependencyTree = await buildDependencyTree(
            entryPath,
            resolvedConfig.transforms,
            resolvedConfig.processEnv,
            transpilationResult.cacheSalt,
            resolvedConfig.cacheDir,
            transpilationResult,
            options.performance,
            resolvedConfig.minChunkBytes,
            resolvedConfig.mergeChunkBytes,
            compiler.api,
            resolvedConfig.target,
            resolvedConfig.mode,
            resolvedConfig.inlineAssets,
        );
    } finally {
        if (!options.compiler) {
            await compiler.close();
        }
    }

    const cssDependencies = dependencyTree.entries.filter(isCssDependency);
    const watchedFilePaths = await buildWatchedFilePaths(
        entryPath,
        dependencyTree.entries,
        publicAssets.sourceDirPath,
    );
    const cssOutputPaths = await writeMergedCssBundle(
        cssDependencies,
        outputDirPath,
    );
    clearCssDependencyRuntimeSource(cssDependencies);

    const moduleIds = assignModuleIds(
        dependencyTree.entries,
        dependencyTree.roots,
    );
    const chunkFileNames = new Map<Chunk, string>();
    const chunkOutputPaths: string[] = [];
    for (const chunk of dependencyTree.chunks) {
        const chunkPath = await writeJsFile(
            outputDirPath,
            generateChunkCode(chunk, moduleIds),
        );
        chunkFileNames.set(chunk, path.basename(chunkPath));
        chunkOutputPaths.push(chunkPath);
    }
    const bundled = generateMainCode(
        dependencyTree,
        moduleIds,
        chunkFileNames,
        { entryPath },
    );
    const outputPath = await writeJsFile(outputDirPath, bundled);

    const htmlOutputPath = await writeLinkedHtmlFile({
        entryPath,
        outputPath,
        cssOutputPaths,
    });
    const compressionStartTime = performance.now();
    const compressedOutputPaths = await compressOutputFiles({
        outputPath,
        chunkOutputPaths,
        cssOutputPaths,
        mode: resolvedConfig.mode,
    });
    const compressionDurationMs = performance.now() - compressionStartTime;

    const outputFiles = await collectOutputFiles({
        outputPath,
        chunkOutputPaths,
        cssOutputPaths,
        htmlOutputPath,
        compressedOutputPaths,
    });

    options.performance.bundleFinished({
        totalDurationMs: performance.now() - bundleStartTime,
        copiedSizeBytes: publicAssets.copiedSizeBytes,
        compressionDurationMs,
        outputFiles,
    });

    return {
        config: resolvedConfig,
        outputPath,
        outputCode: bundled,
        chunkOutputPaths,
        cssOutputPaths,
        compressedOutputPaths,
        watchedFilePaths: [
            ...watchedFilePaths,
            ...transpilationResult.watchedFilePaths,
        ],
    };
}

export async function main(options: MainBundlerOptions = {}): Promise<void> {
    const perfCollect = new BundlerPerformanceCollector();
    await runBundler({
        ...options,
        performance: perfCollect,
    });
    perfCollect.printSummary();
}
