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

// Precomputed from all 448 entries in the Pokémon data (forms and
// evolve-only Pokémon included), judged the same way as
// getAdvancedRuleBans. The outer bounds are the lowest and highest totals,
// used for interpolation.
//
// The inner buckets are 30 wide, where most rules are set, and end on round
// totals, which some Pokémon have (9 at 480, 10 at 510). So a cap set from a
// bar ("over 480") keeps exactly the bars up to it. A floor set from a bar
// ("under 480") also keeps the Pokémon sitting on that total, which the bar
// to its left shows only as a sliver.
export const BST_DISTRIBUTION: {
    total: number;
    buckets: readonly BstBucket[];
} = {
    total: 448,
    buckets: [
        { min: 180, max: 390, label: '≤390', own: 182, cap: 49, floor: 8 },
        { min: 391, max: 420, label: '391–420', own: 28, cap: 25, floor: 21 },
        { min: 421, max: 450, label: '421–450', own: 20, cap: 26, floor: 26 },
        { min: 451, max: 480, label: '451–480', own: 71, cap: 102, floor: 99 },
        { min: 481, max: 510, label: '481–510', own: 81, cap: 140, floor: 151 },
        { min: 511, max: 540, label: '511–540', own: 45, cap: 66, floor: 86 },
        { min: 541, max: 670, label: '541+', own: 21, cap: 40, floor: 57 },
    ],
};

type BstSeries = 'own' | 'cap' | 'floor';

export function getBstSeries(
    kind: AdvancedRule['kind'],
    applyToLines: boolean,
): BstSeries {
    return applyToLines ? kind : 'own';
}

// The round rule value that keeps the bucket and bans the buckets beyond it.
// A floor uses the total the bucket starts after (see BST_DISTRIBUTION), and
// the lowest bucket its own minimum.
export function getBucketLimit(
    bucket: BstBucket,
    kind: AdvancedRule['kind'],
): number {
    if (kind === 'cap') {
        return bucket.max;
    }
    return bucket === BST_DISTRIBUTION.buckets[0] ? bucket.min : bucket.min - 1;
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
