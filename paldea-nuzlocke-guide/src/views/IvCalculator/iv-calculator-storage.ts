import {
    literal,
    object,
    safeParse,
    string,
    union,
} from '@project-dragalge/validator';
import type { NatureMark } from '../../utils/iv-calculator';

const STORAGE_KEY = 'paldea-nuzlocke-guide:iv-calculator';

export const STAT_KEYS = [
    'hp',
    'attack',
    'defense',
    'specialAttack',
    'specialDefense',
    'speed',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

// Fields hold what is shown in the inputs. A `total` of null means the player
// has not edited it, so it follows the default for the other inputs and is
// never saved as a number.
export interface StatRowInputs {
    nature: NatureMark;
    ev: string;
    total: string | null;
}

export interface IvCalculatorInputs {
    pokemonName: string;
    level: string;
    rows: Record<StatKey, StatRowInputs>;
}

const rowSchema = object({
    nature: union([literal('none'), literal('plus'), literal('minus')]),
    ev: string(),
    total: union([string(), literal(null)]),
});

const inputsSchema = object({
    pokemonName: string(),
    level: string(),
    rows: object({
        hp: rowSchema,
        attack: rowSchema,
        defense: rowSchema,
        specialAttack: rowSchema,
        specialDefense: rowSchema,
        speed: rowSchema,
    }),
});

function emptyRow(): StatRowInputs {
    return { nature: 'none', ev: '0', total: null };
}

export function emptyRows(): Record<StatKey, StatRowInputs> {
    return {
        hp: emptyRow(),
        attack: emptyRow(),
        defense: emptyRow(),
        specialAttack: emptyRow(),
        specialDefense: emptyRow(),
        speed: emptyRow(),
    };
}

function initialInputs(): IvCalculatorInputs {
    return { pokemonName: 'Skeledirge', level: '40', rows: emptyRows() };
}

// A cleared total counts as not edited after a reload; this also covers inputs
// saved by an earlier version, which used an empty total for that.
function withDefaultTotals(inputs: IvCalculatorInputs): IvCalculatorInputs {
    const rows = { ...inputs.rows };
    for (const key of STAT_KEYS) {
        if (rows[key].total === '') {
            rows[key] = { ...rows[key], total: null };
        }
    }
    return { ...inputs, rows };
}

export function loadIvCalculatorInputs(): IvCalculatorInputs {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw !== null) {
            const result = safeParse(inputsSchema, JSON.parse(raw));
            if (result.success && result.data.pokemonName !== '') {
                return withDefaultTotals(result.data);
            }
        }
    } catch {
        // Unreadable storage is the same as nothing saved.
    }
    return initialInputs();
}

export function saveIvCalculatorInputs(inputs: IvCalculatorInputs): void {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
    } catch (error) {
        console.error('Could not save the IV calculator inputs.', error);
    }
}
