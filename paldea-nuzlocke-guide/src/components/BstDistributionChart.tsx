import { css, cx } from '@project-dragalge/css-in-js';
import { useState } from 'react';
import { type AdvancedRule, formatAdvancedRule } from '../utils/advanced-rules';
import {
    BST_DISTRIBUTION,
    estimateEligible,
    formatEligibleEstimate,
    getBstSeries,
    getBucketLimit,
    getEligibleShare,
} from '../utils/bst-distribution';

interface BstDistributionChartProps {
    kind: AdvancedRule['kind'];
    value: number | undefined;
    applyToLines: boolean;
    onSelect: (value: number) => void;
}

export function BstDistributionChart({
    kind,
    value,
    applyToLines,
    onSelect,
}: BstDistributionChartProps) {
    const [previewValue, setPreviewValue] = useState<number | undefined>();
    const series = getBstSeries(kind, applyToLines);
    const { buckets } = BST_DISTRIBUTION;
    const peak = Math.max(...buckets.map((bucket) => bucket[series]));
    const shownValue = previewValue ?? value;
    const previewRule =
        previewValue === undefined ? undefined : { kind, value: previewValue };

    return (
        <figure className={figure}>
            <fieldset
                className={group}
                aria-label="Pokémon per base stat total range"
                onMouseLeave={() => setPreviewValue(undefined)}
            >
                <div className={bars}>
                    {buckets.map((bucket) => {
                        const count = bucket[series];
                        const height = `${(count / peak) * 100}%`;
                        const limit = getBucketLimit(bucket, kind);
                        const eligibleShare =
                            shownValue === undefined
                                ? 1
                                : getEligibleShare(bucket, {
                                      kind,
                                      value: shownValue,
                                  });
                        return (
                            <button
                                key={bucket.label}
                                type="button"
                                className={column}
                                aria-label={`Keep BST ${bucket.label} and ${kind === 'cap' ? 'lower' : 'higher'}`}
                                title={`BST ${bucket.label}: ~${Math.round(count / 5) * 5} Pokémon. Click to ban everything ${kind === 'cap' ? 'stronger' : 'weaker'}.`}
                                onMouseEnter={() => setPreviewValue(limit)}
                                onFocus={() => setPreviewValue(limit)}
                                onBlur={(event) => {
                                    const row =
                                        event.currentTarget.parentElement;
                                    const next = event.relatedTarget;
                                    if (
                                        !(next instanceof Node) ||
                                        !row?.contains(next)
                                    ) {
                                        setPreviewValue(undefined);
                                    }
                                }}
                                onClick={() => {
                                    onSelect(limit);
                                    setPreviewValue(undefined);
                                }}
                            >
                                <span className={track} style={{ height }}>
                                    <span
                                        className={cx(
                                            fill,
                                            previewRule && previewFill,
                                        )}
                                        style={{
                                            height: `${eligibleShare * 100}%`,
                                        }}
                                    />
                                </span>
                                <span
                                    className={hitArea}
                                    style={{
                                        height: `max(${height}, ${MIN_HIT_HEIGHT})`,
                                    }}
                                />
                            </button>
                        );
                    })}
                </div>
            </fieldset>
            <div className={labels} aria-hidden="true">
                {buckets.map((bucket) => (
                    <span key={bucket.label}>{bucket.label}</span>
                ))}
            </div>
            {previewRule ? (
                <span className={caption}>
                    {`Ban ${formatAdvancedRule(previewRule)}. ${formatEligibleEstimate(
                        estimateEligible(previewRule, applyToLines),
                    )}`}
                </span>
            ) : (
                <span className={caption} aria-hidden="true">
                    Base stat total, Pokémon per range
                </span>
            )}
        </figure>
    );
}

const MIN_HIT_HEIGHT = '1.6rem';

const figure = css`
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
`;

// Only groups the bar buttons. The inner div does the layout, since flex on
// a fieldset doesn't give the bars a height to fill.
const group = css`
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
`;

const bars = css`
    display: flex;
    align-items: flex-end;
    gap: var(--space-1);
    height: 9.6rem;
    padding-bottom: 0.1rem;
    border-bottom: 0.1rem solid var(--color-border);
`;

// The column lays out the bar and takes keyboard focus, but only the bar
// (hitArea) reacts to the pointer, so the empty space above it does not.
// Gaps and that space belong to the group, whose mouseleave clears the
// preview, so moving between bars does not flicker.
const column = css`
    position: relative;
    display: flex;
    flex: 1;
    align-items: flex-end;
    height: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    pointer-events: none;

    @media (hover: hover) {
        --hover-outline: var(--color-accent-warm);
    }

    &:hover {
        --bar-outline: var(--hover-outline);
    }

    &:focus-visible {
        outline: none;
        --bar-outline: var(--color-accent-warm);
    }
`;

const track = css`
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    width: 100%;
    min-height: 0.4rem;
    overflow: hidden;
    border-radius: var(--radius-sm) var(--radius-sm) 0 0;
    outline: 0.2rem solid var(--bar-outline, transparent);
    outline-offset: 0.1rem;
    background: var(--color-bg);
`;

const fill = css`
    display: block;
    width: 100%;
    background: var(--color-accent-warm);
    transition:
        height 0.15s,
        background-color 0.15s;

    @media (prefers-reduced-motion: reduce) {
        transition: none;
    }
`;

const previewFill = css`
    background: var(--color-accent-warm-hover);
`;

const hitArea = css`
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    pointer-events: auto;
    cursor: pointer;
`;

const labels = css`
    display: flex;
    gap: var(--space-1);
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);

    & > span {
        flex: 1;
        min-width: 0;
        line-height: 1.2;
        text-align: center;
        overflow-wrap: anywhere;
    }
`;

const caption = css`
    margin-bottom: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    text-align: center;
`;
