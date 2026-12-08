import { css } from '@project-dragalge/css-in-js';
import type { AdvancedRule } from '../utils/advanced-rules';
import {
    BST_DISTRIBUTION,
    getBstSeries,
    getEligibleShare,
} from '../utils/bst-distribution';

interface BstDistributionChartProps {
    kind: AdvancedRule['kind'];
    value: number | undefined;
    applyToLines: boolean;
}

export function BstDistributionChart({
    kind,
    value,
    applyToLines,
}: BstDistributionChartProps) {
    const series = getBstSeries(kind, applyToLines);
    const { buckets } = BST_DISTRIBUTION;
    const peak = Math.max(...buckets.map((bucket) => bucket[series]));

    return (
        <figure
            className={figure}
            role="img"
            aria-label="Pokémon per base stat total range"
        >
            <div className={bars}>
                {buckets.map((bucket) => {
                    const count = bucket[series];
                    const eligibleShare =
                        value === undefined
                            ? 1
                            : getEligibleShare(bucket, { kind, value });
                    return (
                        <div
                            key={bucket.label}
                            className={column}
                            title={`BST ${bucket.label}: ~${Math.round(count / 5) * 5} Pokémon`}
                        >
                            <div
                                className={track}
                                style={{ height: `${(count / peak) * 100}%` }}
                            >
                                <div
                                    className={fill}
                                    style={{
                                        height: `${eligibleShare * 100}%`,
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className={labels} aria-hidden="true">
                {buckets.map((bucket) => (
                    <span key={bucket.label}>{bucket.label}</span>
                ))}
            </div>
            <span className={axisTitle} aria-hidden="true">
                Base stat total, Pokémon per range
            </span>
        </figure>
    );
}

const figure = css`
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
`;

const bars = css`
    display: flex;
    align-items: flex-end;
    gap: var(--space-1);
    height: 9.6rem;
    padding-bottom: 0.1rem;
    border-bottom: 0.1rem solid var(--color-border);
`;

const column = css`
    display: flex;
    flex: 1;
    align-items: flex-end;
    height: 100%;
`;

const track = css`
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    width: 100%;
    min-height: 0.4rem;
    overflow: hidden;
    border-radius: var(--radius-sm) var(--radius-sm) 0 0;
    background: var(--color-bg);
`;

const fill = css`
    width: 100%;
    background: var(--color-accent-warm);
    transition: height 0.15s;

    @media (prefers-reduced-motion: reduce) {
        transition: none;
    }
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

const axisTitle = css`
    margin-bottom: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    text-align: center;
`;
