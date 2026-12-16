# Bundler Instructions

The bundler package owns the app bundling pipeline, transforms, development
server, and emitted runtime. Keep changes aligned with the actual pipeline and
verify emitted behavior, not only TypeScript compilation.

## Pipeline and Runtime

- `src/main.ts` defines `BundlerConfig`, transform contracts, and
  `runBundler()`. Trace the pipeline through `src/bundle.ts` and its focused
  modules before changing build ordering or output behavior.
- The dependency graph applies module transforms and then post-module
  transforms across collected dependencies. Use those hooks rather than adding
  CSS or minifier workarounds to unrelated output stages.
- The emitted module runtime is CommonJS-style. When changing dependency
  resolution or generated wrappers, verify resolved dependencies are compatible
  with that runtime; a successful bundle is not sufficient proof of runtime
  correctness.
- Application files and ESM files from outside the source root become CommonJS
  through the TypeScript API. A file is ESM by Node's rule (`.mjs`, or the nearest
  `package.json` has `type: module`; see `isEsmFile`), so a generated CommonJS file
  in a `type: module` package must be named `.cjs`. ESM files are converted one at
  a time in `src/transpile/esm.ts`, with no type checking. `import.meta` and
  top-level await are unsupported and are syntax errors in the emitted bundle.
- TypeScript leaves each `require` at its import's source position, while ESM runs
  imports before the module body. `src/graph/hoist-requires.ts` moves them up on the
  AST-lite program for all TypeScript-emitted modules, and leaves real CommonJS
  alone. It relies on TypeScript's one-statement-per-line emit. Import cycles
  rely on CommonJS partial exports: hoisted functions are visible across a cycle,
  but reading a `const` from a cycle partner while modules load is not supported.
- Lazy loading splits the graph along literal `import()` calls. Everything
  statically reachable from the entry is the main file; each other `import()`
  target is a lazy root whose chunks are loaded by a thenable stub in the main
  table (`src/graph/chunker.ts`, `src/generate-runtime.ts`). `import()` is
  recognised only by the CommonJS shape TypeScript emits for it
  (`dynamicImportRegex` in `src/graph/parser.ts`); keep that regex and the
  emitted shape in step. Deliberately unsupported: non-literal `import()`
  specifiers (the parser only sees string literals, so such a call is not
  bundled and fails at runtime, not at build time), per-chunk CSS (all CSS is
  one render-blocking file), ES-module chunks and load retries. Importing a
  module both statically and dynamically from the same module fails the build.
  Modules outside main are grouped by the set of roots that reach them, then
  chunks under `mergeChunkBytes` (at least `minChunkBytes`) are merged in chunk
  order until each reaches it, so a root can load modules it does not use.
  The group left over, if under `minChunkBytes`, moves into the file holding
  its `import()` calls (main only if they are all in main, or the one lazy
  chunk they are all in), so main grows by at most `minChunkBytes`. Modules are
  never duplicated. Chunks are classic scripts
  that call `Object.assign(m, ...)` on the main script's top-level `m`, and the
  chunk loader needs a browser `document`. A chunk script that fails to load
  rejects the `import()` with an `Error` whose `name` is `ChunkLoadError` and
  whose `chunk` property is the file name; apps match on that name. Scripts that
  load but throw while evaluating, and hung requests, are not covered.
- `inlineAssets` in `BundlerConfig` is an opt-in list of extensions (supported
  ones are in `src/utils/inline-assets.ts`). `processFile` turns an imported
  file with a listed extension into a CommonJS module whose `default` is a
  base64 data URI, skipping module transforms; without the option such a file
  is parsed as JS. The data lives in the importing chunk, so import large or
  numerous assets only from lazy modules. The list is part of the transform
  cache key.
- `import(/* bundler:prefetch */ './x')` makes the first line of the main
  script add a `<link rel="prefetch">` for each chunk of that lazy root. The
  browser fetches them at idle priority into its HTTP cache, and the `import()`
  still loads and evaluates them. They are not linked from the HTML because that
  delays first paint on slow connections. The pragma relies on TypeScript
  keeping the comment inside `require(`. The minifier preserves every
  `/* bundler:<directive> */` comment, and
  `findDependencies` reads it after all module transforms. ESM files from outside the
  source root are emitted with `--removeComments` and cannot use it.
- Public assets are copied from the `public/` directory beside the entry file.
  Check the output and dev-server serving behavior when changing asset handling.
- Treat the resolver as intentionally constrained. Confirm supported package
  and extension resolution in `src/node-modules-resolver.ts`; do not assume it
  behaves like Node's full ESM resolver.

## Transforms and AST-lite

- Transforms are versioned and can implement `moduleTransform` and/or
  `postModuleTransform`. Keep transform metadata scoped to the pipeline
  contract and preserve dependency ordering. A module request carries the
  build `mode`; the mode is part of the transform cache key, so dev and
  production builds never share transformed output.
- The AST-lite parser represents strings, templates, and regular expressions
  as protected nodes. Minification or rewriting must not alter their contents.
  Extend the parser/minifier integration tests with source cases for syntax
  changes.
- `AST_LITE_VERSION` is shared with `css-in-js/src/ast-types.ts` and
  `redact-plugin/src/ast-types.ts`. Coordinate
  incompatible AST changes with `css-in-js`, update both contracts together,
  and rebuild both packages.
- The bundler test suite has integration tests that bundle a temporary project
  and execute its output. Add parser and minifier regression cases there;
  do not rely on a successful build alone.

## Development Server

- `src/dev-server/` owns watch/rebuild and browser reload behavior; it is not
  the production build command. Preserve the server's startup, rebuild failure,
  and shutdown behavior when changing its lifecycle.
- App Playwright tests use the dev-server CLI with watching disabled and a
  dynamically assigned port. Keep its readiness output compatible with
  `paldea-nuzlocke-guide/playwright.config.ts`.
- Keep static serving behavior shared with the production serve path where
  appropriate; verify compressed and uncompressed asset responses when
  changing output or serving logic.

## Commands

From the repository root:

```powershell
npm run build --prefix bundler
npm run test --prefix bundler
npm run lint --prefix bundler
```

The bundler build transpiles with `--noCheck`; its lint script runs the package
TypeScript check.