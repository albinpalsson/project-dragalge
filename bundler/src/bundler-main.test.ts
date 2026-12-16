import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import vm from 'node:vm';
import { runBundler } from './main.ts';
import { BundlerPerformanceCollector } from './performance-collector.ts';

async function withTmpDir(fn: (dir: string) => Promise<void>): Promise<void> {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'bundler-test-'));
    try {
        await fn(dir);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}

test('bundles a two-file TS app with a CSS import and produces correct js, css, and html output', async () => {
    await withTmpDir(async (tmpDir) => {
        const srcDir = path.join(tmpDir, 'src');
        await mkdir(srcDir, { recursive: true });

        await writeFile(
            path.join(srcDir, 'math.ts'),
            [
                'export function multiply(a: number, b: number): number {',
                '  return a * b;',
                '}',
            ].join('\n'),
            'utf8',
        );

        await writeFile(
            path.join(srcDir, 'index.ts'),
            [
                "import { multiply } from './math';",
                "import './styles.css';",
                'const values: number[] = [];',
                'if (true) for (let i = 0; i < 3; i++) values.push(i);',
                "let label = 'bad';",
                'switch (values.length) {',
                "  case 3: label = 'ok'; break;",
                "  default: label = 'bad';",
                '}',
                "if (label === 'ok') console.log(multiply(3, 7));",
                "if (label !== 'ok') console.log('unexpected');",
                'console.log(values.join(","), label);',
                'function buildQuery(whereClause: string): string {',
                // biome-ignore lint/suspicious/noTemplateCurlyInString: this is bundled TS source, not an interpolation
                "  return `select * from t${whereClause ? ` where ${whereClause}` : ''}`;",
                '}',
                "console.log(buildQuery('id = 1'));",
                "console.log(buildQuery(''));",
                "import('./lazy').then((lazy) => console.log(lazy.lazyValue()));",
            ].join('\n'),
            'utf8',
        );

        await writeFile(
            path.join(srcDir, 'lazy.ts'),
            [
                'export function lazyValue(): string {',
                "  return 'lazy-ok';",
                '}',
            ].join('\n'),
            'utf8',
        );

        await writeFile(
            path.join(srcDir, 'styles.css'),
            'body { color: red; }\n',
            'utf8',
        );

        await writeFile(
            path.join(srcDir, 'global.d.ts'),
            "declare module '*.css';\n",
            'utf8',
        );

        await writeFile(
            path.join(tmpDir, 'tsconfig.json'),
            [
                '{',
                '  "compilerOptions": {',
                '    "target": "ES2022",',
                '    "moduleResolution": "Bundler",',
                '    "strict": true,',
                '    "skipLibCheck": true,',
                '    "noUncheckedSideEffectImports": false',
                '  },',
                '  "include": ["src"]',
                '}',
            ].join('\n'),
            'utf8',
        );

        await writeFile(
            path.join(srcDir, 'index.html'),
            [
                '<!DOCTYPE html>',
                '<html>',
                '<head>',
                '<!-- bundler:css -->',
                '</head>',
                '<body>',
                '<!-- bundler:js -->',
                '</body>',
                '</html>',
            ].join('\n'),
            'utf8',
        );

        const result = await runBundler({
            cwd: tmpDir,
            performance: new BundlerPerformanceCollector({ write() {} }),
            configOverrides: {
                entry: 'src/index.ts',
                outputDir: 'dist',
                mode: 'production',
                // The lazy module is tiny; keep it out of the main bundle.
                minChunkBytes: 0,
            },
        });

        // --- CSS ---
        assert.equal(result.cssOutputPaths.length, 1);
        const cssContent = await readFile(result.cssOutputPaths[0], 'utf8');
        assert.equal(cssContent, 'body{color:red}');

        // --- HTML ---
        const htmlPath = path.join(
            path.dirname(result.outputPath),
            'index.html',
        );
        const htmlContent = await readFile(htmlPath, 'utf8');
        const jsBasename = path.basename(result.outputPath);
        const cssBasename = path.basename(result.cssOutputPaths[0]);
        assert.match(
            htmlContent,
            new RegExp(`<link rel="stylesheet" href="${cssBasename}">`),
        );
        assert.match(
            htmlContent,
            new RegExp(`<script defer src="${jsBasename}"></script>`),
        );

        // --- Lazy chunk: separate file, compressed, not in the main bundle ---
        assert.equal(result.chunkOutputPaths.length, 1);
        const chunkPath = result.chunkOutputPaths[0];
        assert.ok(result.compressedOutputPaths.includes(`${chunkPath}.br`));

        const jsContent = await readFile(result.outputPath, 'utf8');

        // --- JS: execute in a mocked browser, which loads chunk scripts ---
        const browser = new MockBrowser(path.join(tmpDir, 'dist'));
        browser.run(jsContent);
        const { logs } = browser;
        assert.equal(logs[0], 21);
        assert.equal(logs[1], '0,1,2');
        assert.equal(logs[2], 'ok');
        assert.equal(logs[3], 'select * from t where id = 1');
        assert.equal(logs[4], 'select * from t');

        await waitFor(() => assert.equal(logs[5], 'lazy-ok'));
    });
});

test('fetches chunks of bundler:prefetch imports when the main script starts', async () => {
    await withTmpDir(async (tmpDir) => {
        const srcDir = path.join(tmpDir, 'src');
        await mkdir(srcDir, { recursive: true });

        await writeFile(
            path.join(srcDir, 'index.ts'),
            [
                "import(/* bundler:prefetch */ './prefetched').then((m) => console.log(m.value));",
                "import('./later').then((m) => console.log(m.value));",
            ].join('\n'),
            'utf8',
        );
        await writeFile(
            path.join(srcDir, 'prefetched.ts'),
            "export const value = 'prefetched-ok';\n",
            'utf8',
        );
        await writeFile(
            path.join(srcDir, 'later.ts'),
            "export const value = 'later-ok';\n",
            'utf8',
        );
        await writeFile(
            path.join(tmpDir, 'tsconfig.json'),
            JSON.stringify({
                compilerOptions: {
                    target: 'ES2022',
                    moduleResolution: 'Bundler',
                    skipLibCheck: true,
                },
                include: ['src'],
            }),
            'utf8',
        );

        const result = await runBundler({
            cwd: tmpDir,
            performance: new BundlerPerformanceCollector({ write() {} }),
            configOverrides: {
                entry: 'src/index.ts',
                outputDir: 'dist',
                mode: 'production',
                minChunkBytes: 0,
            },
        });

        assert.equal(result.chunkOutputPaths.length, 2);
        const chunks = await Promise.all(
            result.chunkOutputPaths.map(async (chunkPath) => ({
                name: path.basename(chunkPath),
                code: await readFile(chunkPath, 'utf8'),
            })),
        );
        const prefetched = chunks.find((chunk) =>
            chunk.code.includes('prefetched-ok'),
        );
        const later = chunks.find((chunk) => chunk.code.includes('later-ok'));
        assert.ok(prefetched && later);

        const browser = new MockBrowser(path.join(tmpDir, 'dist'));
        browser.run(await readFile(result.outputPath, 'utf8'));
        assert.deepEqual(browser.prefetches, [prefetched.name]);
        await waitFor(() =>
            assert.deepEqual([...browser.logs].sort(), [
                'later-ok',
                'prefetched-ok',
            ]),
        );
    });
});

test('merges small lazy chunks and moves a tiny leftover into main', async () => {
    await withTmpDir(async (tmpDir) => {
        const srcDir = path.join(tmpDir, 'src');
        await mkdir(srcDir, { recursive: true });

        // Two small pages and a large one, plus a tiny lazy module. `store`
        // is shared by about and game.
        const files: Record<string, string> = {
            'index.ts': [
                'async function main(): Promise<void> {',
                "  const about = await import('./about');",
                '  console.log(about.render());',
                "  const licenses = await import(/* bundler:prefetch */ './licenses');",
                '  console.log(licenses.render());',
                "  const game = await import('./game');",
                '  console.log(game.render());',
                "  const tiny = await import('./tiny');",
                '  console.log(tiny.value);',
                '}',
                'main();',
            ].join('\n'),
            'store.ts': [
                'let visits = 0;',
                'export function visit(page: string): string {',
                '  visits += 1;',
                "  return page + ':' + visits;",
                '}',
            ].join('\n'),
            'about.ts': [
                "import { visit } from './store';",
                `export const notes = '${'a'.repeat(3000)}';`,
                "export function render(): string { return visit('about'); }",
            ].join('\n'),
            'licenses.ts': [
                `export const notes = '${'l'.repeat(3000)}';`,
                "export function render(): string { return 'licenses-ok'; }",
            ].join('\n'),
            'game.ts': [
                "import { visit } from './store';",
                `export const notes = '${'g'.repeat(10000)}';`,
                "export function render(): string { return visit('game'); }",
            ].join('\n'),
            'tiny.ts': "export const value = 'tiny-ok';\n",
        };
        for (const [name, code] of Object.entries(files)) {
            await writeFile(path.join(srcDir, name), code, 'utf8');
        }
        await writeFile(
            path.join(tmpDir, 'tsconfig.json'),
            JSON.stringify({
                compilerOptions: {
                    target: 'ES2022',
                    moduleResolution: 'Bundler',
                    skipLibCheck: true,
                },
                include: ['src'],
            }),
            'utf8',
        );

        const build = () =>
            runBundler({
                cwd: tmpDir,
                performance: new BundlerPerformanceCollector({ write() {} }),
                configOverrides: {
                    entry: 'src/index.ts',
                    outputDir: 'dist',
                    mode: 'production',
                    minChunkBytes: 1000,
                    mergeChunkBytes: 5000,
                },
            });
        const result = await build();

        // about + store + licenses reach 5000 together and game is large on
        // its own. tiny is left over under 1000 and joins main, its importer.
        assert.equal(result.chunkOutputPaths.length, 2);
        const chunks = await Promise.all(
            result.chunkOutputPaths.map(async (chunkPath) => ({
                name: path.basename(chunkPath),
                code: await readFile(chunkPath, 'utf8'),
            })),
        );
        const pages = chunks.find((chunk) =>
            chunk.code.includes('licenses-ok'),
        );
        const game = chunks.find((chunk) => chunk.code.includes('ggggg'));
        assert.ok(pages && game && pages !== game);
        const mainCode = await readFile(result.outputPath, 'utf8');
        assert.ok(mainCode.includes('tiny-ok'));

        // Each file is fetched once, and the shared store is one instance
        // across both files.
        const browser = new MockBrowser(path.join(tmpDir, 'dist'));
        browser.run(mainCode);
        assert.deepEqual(browser.prefetches, [pages.name]);
        await waitFor(() =>
            assert.deepEqual(browser.logs, [
                'about:1',
                'licenses-ok',
                'game:2',
                'tiny-ok',
            ]),
        );
        assert.deepEqual(browser.requestedScripts, [pages.name, game.name]);

        // The same input gives the same files.
        const again = await build();
        assert.deepEqual(
            [again.outputPath, ...again.chunkOutputPaths].map((file) =>
                path.basename(file),
            ),
            [result.outputPath, ...result.chunkOutputPaths].map((file) =>
                path.basename(file),
            ),
        );
    });
});

/**
 * A vm context standing in for a page: it records console output and answers
 * the chunk loader's `<script>` injections by running the file from `distDir`.
 */
class MockBrowser {
    readonly logs: unknown[] = [];
    readonly requestedScripts: string[] = [];
    readonly prefetches: string[] = [];
    private readonly context: vm.Context;
    constructor(distDir: string) {
        this.context = vm.createContext({
            console: {
                log: (...args: unknown[]) => {
                    this.logs.push(...args);
                },
            },
            document: {
                createElement: () => ({}),
                head: {
                    appendChild: (script: {
                        src: string;
                        onload: () => void;
                        rel?: string;
                        href?: string;
                    }) => {
                        if (script.rel === 'prefetch') {
                            this.prefetches.push(script.href ?? '');
                            return;
                        }
                        this.requestedScripts.push(script.src);
                        readFile(path.join(distDir, script.src), 'utf8')
                            .then((code) => this.run(code))
                            .then(() => script.onload());
                    },
                },
            },
        });
    }

    run(code: string): void {
        vm.runInContext(code, this.context);
    }
}

/** Retries `assertion` until it stops throwing; rethrows its last error on timeout. */
async function waitFor(assertion: () => void, timeoutMs = 5000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (true) {
        try {
            assertion();
            return;
        } catch (error) {
            if (Date.now() >= deadline) {
                throw error;
            }
            await sleep(10);
        }
    }
}
