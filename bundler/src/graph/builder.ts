import { stat } from 'node:fs/promises';
import path from 'node:path';
import type { API } from 'typescript/async';
import { AST_LITE_VERSION } from '../ast-lite/index.ts';
import type { BundlerMode, BundlerTarget, Transform } from '../main.ts';
import { ModuleTransformCache } from '../module-transform-cache.ts';
import { NodeModulesResolver } from '../node-modules-resolver.ts';
import type { BundlerPerformanceCollector } from '../performance-collector.ts';
import type { ProcessedFileResult } from '../processed-file-result.ts';
import { SCANNER_VERSION } from '../scanner/index.ts';
import { EsmTranspiler } from '../transpile/esm.ts';
import type { TranspilationResult } from '../transpile/index.ts';
import { isRelativeSpecifier, resolveRelativePath } from '../utils/index.ts';
import { splitIntoChunks } from './chunker.ts';
import { emitDeterministicEntries } from './emitter.ts';
import { HOIST_VERSION } from './hoist-requires.ts';
import { processFile } from './processor.ts';
import type {
    BuildDependencyTreeResult,
    ResolvedRequire,
    VisitState,
} from './types.ts';

const buildTransformCacheKey = (
    transforms: Transform[],
    cacheSalt: string | undefined,
    mode: BundlerMode,
    inlineAssets: string[],
): string => {
    const BUNDLER_VERSION = '0.1.0';
    const transformVersions = transforms.map((transform) => transform.version);
    const parts = [
        BUNDLER_VERSION,
        `ast:${AST_LITE_VERSION}`,
        `scanner:${SCANNER_VERSION}`,
        `hoist:${HOIST_VERSION}`,
        `mode:${mode}`,
        `inline:${inlineAssets.join(',')}`,
        ...transformVersions,
    ];
    if (cacheSalt) {
        parts.push(`precompile:${cacheSalt}`);
    }
    return parts.join('|');
};

export async function buildDependencyTree(
    entryFilePath: string,
    applicationTransforms: Transform[],
    processEnv: Record<string, string | undefined>,
    cacheSalt: string,
    cacheDir: string,
    transpilation: TranspilationResult,
    perfCollect: BundlerPerformanceCollector,
    minChunkBytes: number,
    mergeChunkBytes: number,
    typescriptApi: API,
    target: BundlerTarget | undefined,
    mode: BundlerMode,
    inlineAssets: string[] = [],
): Promise<BuildDependencyTreeResult> {
    const normalizedEntryPath = path.resolve(entryFilePath);
    const { createEnvInjectTransform } = await import(
        '../transforms/env-inject.ts'
    );
    const { createMinifierTransform } = await import(
        '../transforms/minifier.ts'
    );
    const { createCssMinifierTransform } = await import(
        '../transforms/css-minifier.ts'
    );

    const transforms: Transform[] = [
        createEnvInjectTransform(processEnv),
        ...applicationTransforms,
        createMinifierTransform(),
        createCssMinifierTransform(),
    ];
    const cacheKey = buildTransformCacheKey(
        transforms,
        cacheSalt,
        mode,
        inlineAssets,
    );
    const moduleTransformCache = await ModuleTransformCache.open({
        cacheDir,
        cacheKey,
    });
    const nodeModulesResolver = new NodeModulesResolver();
    const esmTranspiler = new EsmTranspiler(
        typescriptApi,
        target,
        nodeModulesResolver,
    );
    const visited = new Map<string, VisitState>();

    async function visit(currentFilePath: string): Promise<void> {
        const normalizedPath = path.resolve(currentFilePath);
        const existingState = visited.get(normalizedPath);
        if (existingState) {
            return;
        }

        visited.set(normalizedPath, { status: 'pending' });

        const sourceStats = await stat(normalizedPath);
        const cacheLookup = await moduleTransformCache.get(normalizedPath, {
            sourceMtimeMs: sourceStats.mtimeMs,
            sourceSize: sourceStats.size,
        });

        let result: ProcessedFileResult;
        if (cacheLookup) {
            perfCollect?.add(
                'moduleTransform',
                normalizedPath,
                0,
                sourceStats.size,
                cacheLookup.code.length,
                true,
            );
            result = cacheLookup;
        } else {
            result = await processFile(
                normalizedPath,
                transpilation,
                transforms,
                perfCollect,
                esmTranspiler,
                mode,
                inlineAssets,
            );
            await moduleTransformCache.set(normalizedPath, result);
        }

        const module = {
            ...result,
            path: normalizedPath,
            requires: [] as ResolvedRequire[],
        };

        const dynamicSpecifiers =
            result.type === 'js'
                ? new Set<string>(result.dynamicDependencies)
                : new Set<string>();
        const prefetchSpecifiers =
            result.type === 'js'
                ? new Set<string>(result.prefetchDependencies)
                : new Set<string>();
        const uniqueDependencies = [
            ...new Set<string>([...result.dependencies, ...dynamicSpecifiers]),
        ];
        const resolvedDependencies = await Promise.all(
            uniqueDependencies.map(async (specifier) => {
                const resolvedPath = isRelativeSpecifier(specifier)
                    ? await resolveRelativePath(specifier, normalizedPath)
                    : await nodeModulesResolver.resolve(
                          specifier,
                          normalizedPath,
                      );
                return {
                    specifier,
                    resolvedPath,
                    dynamic: dynamicSpecifiers.has(specifier),
                    prefetch: prefetchSpecifiers.has(specifier),
                };
            }),
        );

        if (module.type === 'js') {
            module.requires.push(...resolvedDependencies);
        }

        visited.set(normalizedPath, { status: 'ready', entry: module });
        await Promise.all(
            resolvedDependencies.map((dependency) =>
                visit(dependency.resolvedPath),
            ),
        );
    }

    await visit(normalizedEntryPath);

    const entries = emitDeterministicEntries(normalizedEntryPath, visited);

    for (const transform of transforms) {
        if (transform.postModuleTransform) {
            await transform.postModuleTransform({ dependencies: entries });
        }
    }

    await moduleTransformCache.finalize();
    return {
        entries,
        ...splitIntoChunks(
            entries,
            normalizedEntryPath,
            minChunkBytes,
            mergeChunkBytes,
        ),
    };
}
