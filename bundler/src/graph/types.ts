import type { ModuleTransformMetadata } from '../main.ts';

export interface ParsedDependency {
    type: 'require' | 'dynamic';
    specifier: string;
    /** Set by a `bundler:prefetch` comment before the specifier. */
    prefetch: boolean;
}

export interface ResolvedRequire {
    specifier: string;
    resolvedPath: string;
    dynamic: boolean;
    /** Set by a `bundler:prefetch` pragma on the `import()`. */
    prefetch: boolean;
}

export interface DependencyModule {
    type: 'js';
    path: string;
    code: string;
    requires: ResolvedRequire[];
    metadata: ModuleTransformMetadata;
}

export interface CssDependency {
    type: 'css';
    path: string;
    code: string;
}

export type DependencyEntry = DependencyModule | CssDependency;

export type VisitState =
    | { status: 'pending' }
    | { status: 'ready'; entry: DependencyEntry };

export interface Chunk {
    entries: DependencyEntry[];
    /**
     * Lazy roots that load this chunk. Small chunks are merged, so a root may
     * not need every module in it.
     */
    roots: string[];
}

export interface LazyRoot {
    path: string;
    /**
     * Every chunk that must be loaded before `path` can be required. Empty
     * when all of the root's modules were moved into main.
     */
    chunks: Chunk[];
    /** Whether the main script should prefetch these chunks at idle priority. */
    prefetch: boolean;
}

export interface ChunkGraph {
    main: DependencyEntry[];
    chunks: Chunk[];
    roots: LazyRoot[];
}

export interface BuildDependencyTreeResult extends ChunkGraph {
    /** Every module in depth-first order, regardless of chunk. */
    entries: DependencyEntry[];
}
