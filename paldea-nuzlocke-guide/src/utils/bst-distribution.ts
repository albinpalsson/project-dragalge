import type { AdvancedRule } from './advanced-rules';

export interface BstBucket {
    min: number;
    max: number;
    label: string;
    // Pokémon counted by their own BST, by the strongest Pokémon they level
    // up into (cap rule with lines on), and by the strongest they can evolve
    // into (floor rule with lines on).
    own: number;
    cap: number;
    floor: number;
}

// Precomputed from all 473 entries in the Pokémon data (forms and
// evolve-only Pokémon included), for rough estimates only. The outer bounds
// are the lowest and highest totals, used for interpolation.
export const BST_DISTRIBUTION: {
    total: number;
    buckets: readonly BstBucket[];
} = {
    total: 473,
    buckets: [
        { min: 180, max: 299, label: '<300', own: 77, cap: 18, floor: 1 },
        { min: 300, max: 399, label: '300–399', own: 112, cap: 33, floor: 6 },
        { min: 400, max: 449, label: '400–449', own: 48, cap: 51, floor: 46 },
        { min: 450, max: 474, label: '450–474', own: 41, cap: 60, floor: 52 },
        { min: 475, max: 499, label: '475–499', own: 81, cap: 123, floor: 133 },
        { min: 500, max: 529, label: '500–529', own: 77, cap: 120, floor: 139 },
        { min: 530, max: 670, label: '530+', own: 37, cap: 68, floor: 96 },
    ],
};

type BstSeries = 'own' | 'cap' | 'floor';

export function getBstSeries(
    kind: AdvancedRule['kind'],
    applyToLines: boolean,
): BstSeries {
    return applyToLines ? kind : 'own';
}

// Assumes a bucket's Pokémon are spread evenly across its range.
export function getEligibleShare(
    bucket: BstBucket,
    rule: AdvancedRule,
): number {
    const width = bucket.max - bucket.min + 1;
    const allowed =
        rule.kind === 'cap'
            ? rule.value - bucket.min + 1
            : bucket.max - rule.value + 1;
    return Math.min(Math.max(allowed / width, 0), 1);
}

export function estimateEligible(
    rule: AdvancedRule,
    applyToLines: boolean,
): number {
    const series = getBstSeries(rule.kind, applyToLines);
    return BST_DISTRIBUTION.buckets.reduce(
        (sum, bucket) => sum + bucket[series] * getEligibleShare(bucket, rule),
        0,
    );
}

export function formatEligibleEstimate(eligible: number): string {
    const total = BST_DISTRIBUTION.total;
    const share = eligible / total;
    if (share < 0.03) {
        return 'Almost no Pokémon stay eligible.';
    }
    if (share > 0.95) {
        return 'Almost all Pokémon stay eligible.';
    }
    const step = eligible < 50 ? 5 : 10;
    const rounded = Math.max(step, Math.round(eligible / step) * step);
    const roundedTotal = Math.round(total / 10) * 10;
    return `About ${rounded} of ${roundedTotal} Pokémon stay eligible.`;
}
