import { css } from '@project-dragalge/css-in-js';
import { useLayoutEffect, useRef, useState } from 'react';
import type { BossBattleProgressRow } from '../../../db/game-db/queries';
import { useStarter } from '../../../hooks/useStarter';
import { splitBanList } from '../../../utils/advanced-rules';
import { useGame } from '../GameContext';
import { useBanListEntriesQuery, useBossBattleProgressQuery } from '../queries';
import { getProgressionComponent } from './progression-components';
import {
    getVisibleProgressionItems,
    PROGRESSION_ITEMS,
    type ProgressionItem,
} from './progression-items';
import { calculateProgression } from './progression-tracker';

export function ProgressionTimeline() {
    const game = useGame();
    const bossBattleProgressQuery = useBossBattleProgressQuery(game.name);

    if (bossBattleProgressQuery.isError) {
        return (
            <p>
                Error loading boss battle progress:{' '}
                {bossBattleProgressQuery.error.message}
            </p>
        );
    }

    if (bossBattleProgressQuery.isPending) {
        return <p>Loading game...</p>;
    }

    return (
        <LoadedProgressionTimeline
            bossProgress={bossBattleProgressQuery.data}
        />
    );
}

interface LoadedProgressionTimelineProps {
    bossProgress: BossBattleProgressRow[];
}

function LoadedProgressionTimeline({
    bossProgress,
}: LoadedProgressionTimelineProps) {
    const game = useGame();
    const starter = useStarter();
    const banListEntries = useBanListEntriesQuery(game.name).data ?? [];
    const { rules } = splitBanList(
        banListEntries.map((entry) => entry.pokemon_name),
    );
    const progressionState = {
        settings: game.settings,
        encounters: game.encounters,
        hasBstRule: rules.length > 0,
    };
    const progression = calculateProgression(
        progressionState,
        bossProgress,
        starter,
    );
    const visibleItems = indexProgressionItems(
        getVisibleProgressionItems(progressionState),
    );
    // Keep the canonical start stable for this visit as settings change visibility.
    const [startIndex] = useState(() =>
        calculateProgressionStart(
            visibleItems,
            progression.nextKey,
            progression.firstUnresolvedKey,
        ),
    );
    const [showPrevious, setShowPrevious] = useState(false);
    const { listRef, anchorBeforeReveal } = useAnchoredReveal(showPrevious);
    const { previousItems, currentItems } = partitionProgressionItems(
        visibleItems,
        startIndex,
    );
    // Earlier steps stay mounted but hidden, so their data is loaded by the
    // time they are revealed and nothing grows above the user afterwards.
    const itemsToRender = [...previousItems, ...currentItems];

    return (
        <>
            {previousItems.length > 0 && !showPrevious && (
                <button
                    type="button"
                    className={progressionReveal}
                    onClick={() => {
                        anchorBeforeReveal();
                        setShowPrevious(true);
                    }}
                >
                    <span>
                        Show previous steps <span aria-hidden="true">↑</span>
                    </span>
                </button>
            )}
            <ol ref={listRef} className={cardList}>
                {itemsToRender.map((item, index) => {
                    const Component = getProgressionComponent(item.key);
                    return (
                        <li
                            key={item.key}
                            className={cardItem}
                            hidden={
                                !showPrevious && index < previousItems.length
                            }
                        >
                            {progression.nextKey === item.key && (
                                <p className={nextStepLabel}>→ Next step</p>
                            )}
                            <Component
                                isNext={progression.nextKey === item.key}
                            />
                        </li>
                    );
                })}
            </ol>
        </>
    );
}

/**
 * Keeps the page from jumping when hidden items above the viewport are
 * revealed. Attach `listRef` to the list, call `anchorBeforeReveal()` right
 * before `isRevealed` becomes true, and the first visible child stays at the
 * same spot on screen.
 */
function useAnchoredReveal(isRevealed: boolean) {
    const listRef = useRef<HTMLOListElement>(null);
    const anchorRef = useRef<{ el: Element; top: number } | undefined>(
        undefined,
    );

    useLayoutEffect(() => {
        const anchor = anchorRef.current;
        anchorRef.current = undefined;
        if (isRevealed && anchor?.el.isConnected) {
            window.scrollBy(
                0,
                anchor.el.getBoundingClientRect().top - anchor.top,
            );
        }
    }, [isRevealed]);

    const anchorBeforeReveal = () => {
        const el = listRef.current?.querySelector(':scope > :not([hidden])');
        anchorRef.current = el
            ? { el, top: el.getBoundingClientRect().top }
            : undefined;
    };

    return { listRef, anchorBeforeReveal };
}

function partitionProgressionItems(
    visibleItems: IndexedProgressionItem[],
    startIndex: number | undefined,
): {
    previousItems: ProgressionItem[];
    currentItems: ProgressionItem[];
} {
    const previousItems: ProgressionItem[] = [];
    const currentItems: ProgressionItem[] = [];

    if (startIndex === undefined) {
        return { previousItems, currentItems };
    }

    for (const { item, canonicalIndex } of visibleItems) {
        if (canonicalIndex < startIndex) {
            previousItems.push(item);
        } else {
            currentItems.push(item);
        }
    }

    return { previousItems, currentItems };
}

const ITEMS_BEFORE_NEXT_STEP = 2;

interface IndexedProgressionItem {
    item: ProgressionItem;
    canonicalIndex: number;
}

const CANONICAL_INDEXES = new Map(
    PROGRESSION_ITEMS.map((item, index) => [item, index]),
);

function indexProgressionItems(
    visibleItems: ProgressionItem[],
): IndexedProgressionItem[] {
    return visibleItems.map((item) => ({
        item,
        canonicalIndex: CANONICAL_INDEXES.get(item) ?? -1,
    }));
}

function calculateProgressionStart(
    visibleItems: IndexedProgressionItem[],
    nextKey: string | undefined,
    firstUnresolvedKey: string | undefined,
): number | undefined {
    if (visibleItems.length === 0) {
        return undefined;
    }

    const matchedNextIndex = visibleItems.findIndex(
        ({ item }) => item.key === nextKey,
    );
    const nextIndex =
        matchedNextIndex < 0 ? visibleItems.length : matchedNextIndex;
    const firstUnresolvedIndex = visibleItems.findIndex(
        ({ item }) => item.key === firstUnresolvedKey,
    );
    const startVisibleIndex = Math.max(
        0,
        (firstUnresolvedIndex < 0 ? nextIndex : firstUnresolvedIndex) -
            ITEMS_BEFORE_NEXT_STEP,
    );

    return visibleItems[startVisibleIndex].canonicalIndex;
}

const cardList = css`
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    list-style: none;
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0;
`;

const cardItem = css`
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    width: 100%;
    min-width: 0;

    &[hidden] {
        display: none;
    }

    > * {
        width: 100%;
        min-width: 0;
    }
`;

const nextStepLabel = css`
    margin: 0;
    color: var(--color-primary);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-bold);
`;

const progressionReveal = css`
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-width: 0;
    min-height: 2.75rem;
    padding: var(--space-2) 0;
    border: 0;
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    cursor: pointer;

    &::before,
    &::after {
        content: '';
        flex: 1;
        min-width: 0;
        border-top: 0.1rem solid var(--color-border);
    }

    > span {
        flex: 0 0 auto;
        padding: var(--space-1) var(--space-3);
        border: 0.1rem solid var(--color-border);
        border-radius: 999px;
        white-space: nowrap;
    }

    &:hover {
        color: var(--color-primary);
    }

    &:hover > span,
    &:hover::before,
    &:hover::after {
        border-color: currentColor;
    }

    &:focus-visible {
        border-radius: var(--radius-sm);
        outline: 0.2rem solid var(--color-primary);
        outline-offset: 0.2rem;
    }
`;
