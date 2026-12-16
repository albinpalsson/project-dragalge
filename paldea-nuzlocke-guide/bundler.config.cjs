// @ts-check

const { configure } = require('@project-dragalge/bundler/configure');
const { cssInJsTransform } = require('@project-dragalge/css-in-js/transform');
const { redactPlugin } = require('@project-dragalge/redact-plugin');

module.exports = configure({
    entry: 'src/index.tsx',
    outputDir: 'dist',
    target: 'es2020',
    cacheDir: '.cache',
    inlineAssets: ['.avif'],
    // Merge lazy chunks under 64 KiB, so a page needs one or two files.
    // minChunkBytes keeps its 8 KiB default, which caps what merging adds to main.
    mergeChunkBytes: 64 * 1024,
    env: {
        GA4_MEASUREMENT_ID: process.env.GA4_MEASUREMENT_ID,
        APP_VERSION: process.env.APP_VERSION,
        GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    },
    transforms: [
        cssInJsTransform(),
        // Include a feature before using it: the stubs fail quietly.
        redactPlugin({
            include: ['class', 'context', 'lazy', 'memo', 'portal', 'suspense'],
        }),
    ],
});
