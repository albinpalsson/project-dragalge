import type { Chunk, ChunkGraph, DependencyEntry, LazyRoot } from './types.ts';

/**
 * Splits the module graph along dynamic `import()` edges.
 *
 * - Everything statically reachable from the entry is the main bundle. Every
 *   other `import()` target is a lazy root.
 * - Modules outside main are grouped by the set of roots that reach them, so a
 *   module shared by two lazy roots lives in exactly one chunk and both roots
 *   load it. Modules are never duplicated, which keeps singletons intact.
 * - Chunks under `mergeChunkBytes` (never less than `minChunkBytes`) are
 *   merged in order until each merged chunk reaches it, so a root may load
 *   modules it does not use.
 * - The group left over at the end, if it is under `minChunkBytes`, moves into
 *   the file that holds the `import()` calls of its roots. That file is already
 *   loaded when they run: main if they are all in main, or the one lazy chunk
 *   they are all in. Main grows by at most `minChunkBytes` this way. If the
 *   calls are in several files, the leftover stays its own chunk.
 *
 * Chunks are created and merged in the order of `entries`, the deterministic
 * depth-first emit order, so the result never depends on path sorting.
 */
export function splitIntoChunks(
    entries: DependencyEntry[],
    entryPath: string,
    minChunkBytes: number,
    mergeChunkBytes: number,
): ChunkGraph {
    const byPath = new Map(entries.map((entry) => [entry.path, entry]));
    const indexOf = new Map(entries.map((entry, index) => [entry.path, index]));
    const byEntryOrder = (a: DependencyEntry, b: DependencyEntry) =>
        (indexOf.get(a.path) ?? 0) - (indexOf.get(b.path) ?? 0);
    const dynamicTargets = new Set<string>();
    const prefetchTargets = new Set<string>();
    const importersOf = new Map<string, string[]>();
    for (const entry of entries) {
        if ('requires' in entry) {
            for (const dependency of entry.requires) {
                if (dependency.dynamic) {
                    dynamicTargets.add(dependency.resolvedPath);
                    importersOf.set(dependency.resolvedPath, [
                        ...(importersOf.get(dependency.resolvedPath) ?? []),
                        entry.path,
                    ]);
                }
                if (dependency.prefetch) {
                    prefetchTargets.add(dependency.resolvedPath);
                }
            }
        }
    }

    function staticClosure(starts: Iterable<string>): Set<string> {
        const seen = new Set<string>();
        const pending = [...starts];
        for (
            let path = pending.pop();
            path !== undefined;
            path = pending.pop()
        ) {
            if (seen.has(path)) {
                continue;
            }
            seen.add(path);
            const entry = byPath.get(path);
            if (entry && 'requires' in entry) {
                for (const dependency of entry.requires) {
                    if (!dependency.dynamic) {
                        pending.push(dependency.resolvedPath);
                    }
                }
            }
        }
        return seen;
    }

    function sizeOf(chunk: Chunk): number {
        let size = 0;
        for (const entry of chunk.entries) {
            if (entry.type === 'js') {
                size += entry.code.length;
            }
        }
        return size;
    }

    const main = staticClosure([entryPath]);
    const roots = [...dynamicTargets].filter((path) => !main.has(path));

    /** Joins chunks into one, keeping entry and root order stable. */
    function combine(group: Chunk[]): Chunk {
        if (group.length === 1) {
            return group[0];
        }
        return {
            entries: group.flatMap((chunk) => chunk.entries).sort(byEntryOrder),
            roots: roots.filter((root) =>
                group.some((chunk) => chunk.roots.includes(root)),
            ),
        };
    }

    const rootsOf = new Map<string, string[]>();
    for (const root of roots) {
        for (const path of staticClosure([root])) {
            if (!main.has(path)) {
                rootsOf.set(path, [...(rootsOf.get(path) ?? []), root]);
            }
        }
    }

    const mainEntries: DependencyEntry[] = [];
    const chunksByKey = new Map<string, Chunk>();
    for (const entry of entries) {
        const owners = rootsOf.get(entry.path);
        // Entries nothing requires (e.g. CSS added by a post-module
        // transform) are not part of any chunk.
        if (!owners) {
            mainEntries.push(entry);
            continue;
        }
        const key = owners.join('\0');
        let chunk = chunksByKey.get(key);
        if (!chunk) {
            chunk = { entries: [], roots: owners };
            chunksByKey.set(key, chunk);
        }
        chunk.entries.push(entry);
    }

    // Merge chunks under the target, in order, into groups that reach it.
    const target = Math.max(minChunkBytes, mergeChunkBytes);
    const groups: Chunk[][] = [];
    let current: Chunk[] = [];
    let currentSize = 0;
    for (const chunk of chunksByKey.values()) {
        const size = sizeOf(chunk);
        if (size >= target) {
            groups.push([chunk]);
            continue;
        }
        if (current.length === 0) {
            groups.push(current);
        }
        current.push(chunk);
        currentSize += size;
        if (currentSize >= target) {
            current = [];
            currentSize = 0;
        }
    }
    const chunks = groups.map(combine);

    // `current` is the group left over under the target, if any.
    const leftover =
        current.length > 0 ? chunks[groups.indexOf(current)] : null;
    if (leftover && sizeOf(leftover) < minChunkBytes) {
        const parents = new Set<Chunk | 'main'>();
        for (const root of leftover.roots) {
            for (const importer of importersOf.get(root) ?? []) {
                parents.add(
                    rootsOf.has(importer)
                        ? (chunks.find((chunk) =>
                              chunk.entries.some(
                                  (entry) => entry.path === importer,
                              ),
                          ) ?? 'main')
                        : 'main',
                );
            }
        }
        const [parent] = parents;
        if (parents.size === 1 && parent !== leftover) {
            chunks.splice(chunks.indexOf(leftover), 1);
            if (parent === 'main') {
                mainEntries.push(...leftover.entries);
                mainEntries.sort(byEntryOrder);
            } else {
                chunks[chunks.indexOf(parent)] = combine([parent, leftover]);
            }
        }
    }

    const lazyRoots: LazyRoot[] = roots.map((root) => ({
        path: root,
        chunks: chunks.filter((chunk) => chunk.roots.includes(root)),
        prefetch: prefetchTargets.has(root),
    }));
    return { main: mainEntries, chunks, roots: lazyRoots };
}
