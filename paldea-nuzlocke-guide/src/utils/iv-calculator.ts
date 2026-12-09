export type NatureMark = 'none' | 'plus' | 'minus';

export const MAX_IV = 31;

// In tenths, so the stat formula stays in integers.
const NATURE_TENTHS: Record<NatureMark, number> = {
    none: 10,
    plus: 11,
    minus: 9,
};

export interface StatInput {
    base: number;
    level: number;
    ev: number;
    nature: NatureMark;
    isHp: boolean;
}

export function calculateStat(
    { base, level, ev, nature, isHp }: StatInput,
    iv: number,
): number {
    const core = Math.floor(
        ((2 * base + iv + Math.floor(ev / 4)) * level) / 100,
    );
    return isHp
        ? core + level + 10
        : Math.floor(((core + 5) * NATURE_TENTHS[nature]) / 10);
}

/**
 * Every IV that gives this stat total, in ascending order. A higher IV never
 * lowers a stat, so the result is one unbroken range, or empty when the
 * inputs cannot all be true.
 */
export function possibleIvs(input: StatInput, total: number): number[] {
    return Array.from({ length: MAX_IV + 1 }, (_, iv) => iv).filter(
        (iv) => calculateStat(input, iv) === total,
    );
}
