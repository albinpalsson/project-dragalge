import { css } from '@project-dragalge/css-in-js';
import type { PokemonBaseStats } from '../../db/pokemon-data/queries';
import {
    calculateStat,
    type NatureMark,
    possibleIvs,
    type StatInput,
} from '../../utils/iv-calculator';
import {
    STAT_KEYS,
    type StatKey,
    type StatRowInputs,
} from './iv-calculator-storage';

const MAX_STAT_EV = 252;
const MAX_TOTAL_EV = 510;

const STAT_LABELS: Record<StatKey, string> = {
    hp: 'HP',
    attack: 'Atk',
    defense: 'Def',
    specialAttack: 'Sp. Atk',
    specialDefense: 'Sp. Def',
    speed: 'Speed',
};

interface IvStatTableProps {
    baseStats: PokemonBaseStats;
    /** Undefined while the level field is not usable. */
    level: number | undefined;
    rows: Record<StatKey, StatRowInputs>;
    onChangeRow: (stat: StatKey, change: Partial<StatRowInputs>) => void;
    onChangeNature: (stat: StatKey, nature: NatureMark) => void;
}

export function IvStatTable({
    baseStats,
    level,
    rows,
    onChangeRow,
    onChangeNature,
}: IvStatTableProps) {
    const evTotal = STAT_KEYS.reduce(
        (sum, key) => sum + Number(rows[key].ev),
        0,
    );

    return (
        <>
            <table className={table}>
                <thead>
                    <tr>
                        <th scope="col">Stat</th>
                        <th scope="col">Nature</th>
                        <th scope="col">EVs</th>
                        <th scope="col">Total</th>
                        <th scope="col">IVs</th>
                    </tr>
                </thead>
                <tbody>
                    {STAT_KEYS.map((key) => {
                        const label = STAT_LABELS[key];
                        const row = rows[key];
                        const ev = Number(row.ev);
                        const isEvValid =
                            Number.isInteger(ev) &&
                            ev >= 0 &&
                            ev <= MAX_STAT_EV;
                        const input: StatInput | undefined =
                            level !== undefined && isEvValid
                                ? {
                                      base: baseStats[key],
                                      level,
                                      ev,
                                      nature: row.nature,
                                      isHp: key === 'hp',
                                  }
                                : undefined;
                        const total =
                            row.total ??
                            (input ? String(calculateStat(input, 0)) : '');
                        const ivs =
                            input && total !== ''
                                ? possibleIvs(input, Number(total))
                                : undefined;

                        return (
                            <tr key={key}>
                                <th scope="row">{label}</th>
                                <td>
                                    {key !== 'hp' && (
                                        <select
                                            className={`${field} ${natureField}`}
                                            aria-label={`${label} nature`}
                                            value={row.nature}
                                            onChange={(event) =>
                                                onChangeNature(
                                                    key,
                                                    event.target
                                                        .value as NatureMark,
                                                )
                                            }
                                        >
                                            <option value="none" />
                                            <option value="plus">+</option>
                                            <option value="minus">−</option>
                                        </select>
                                    )}
                                </td>
                                <td>
                                    <input
                                        className={field}
                                        aria-label={`${label} EVs`}
                                        aria-invalid={!isEvValid}
                                        type="number"
                                        min={0}
                                        max={MAX_STAT_EV}
                                        value={row.ev}
                                        onChange={(event) =>
                                            onChangeRow(key, {
                                                ev: event.target.value,
                                            })
                                        }
                                    />
                                </td>
                                <td>
                                    <input
                                        className={field}
                                        aria-label={`${label} total`}
                                        type="number"
                                        min={1}
                                        value={total}
                                        onChange={(event) =>
                                            onChangeRow(key, {
                                                total: event.target.value,
                                            })
                                        }
                                    />
                                </td>
                                <td
                                    className={result}
                                    data-testid={`iv-${key}`}
                                >
                                    {ivs ? formatRange(ivs) : '–'}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            {evTotal > MAX_TOTAL_EV && (
                <p className={warning} role="alert">
                    EVs add up to {evTotal}. A Pokémon can have at most{' '}
                    {MAX_TOTAL_EV}.
                </p>
            )}
        </>
    );
}

function formatRange(ivs: number[]): string {
    if (ivs.length === 0) {
        return 'No match';
    }
    const first = ivs[0];
    const last = ivs[ivs.length - 1];
    return first === last ? String(first) : `${first}–${last}`;
}

const table = css`
    width: 100%;
    max-width: 80rem;
    border-collapse: collapse;
    /* Makes the browser draw the number spinners and menus for the theme. */
    color-scheme: dark;

    :root[data-theme='light'] & {
        color-scheme: light;
    }

    th,
    td {
        padding: var(--space-2)
            clamp(var(--space-1), 4vw - 1.2rem, var(--space-3));
        text-align: left;
    }

    tbody th {
        white-space: nowrap;
    }

    thead th {
        color: var(--color-text-muted);
        font-size: var(--font-size-sm);
        font-weight: 500;
    }

    /* Fits "No match", so typing does not shift the columns. */
    thead th:last-child {
        width: 7rem;
    }

    tbody tr:nth-child(even) {
        background: var(--color-surface-alt);
    }
`;

const field = css`
    width: clamp(5.25ch, 14vw, 12ch);
    padding: var(--space-2) clamp(var(--space-1), 3vw - 1rem, var(--space-2));
    font-size: var(--font-size-base);
    color: var(--color-text);
    background: var(--color-bg);
    border: 0.1rem solid var(--color-border);
    border-radius: var(--radius-sm);

    &[aria-invalid='true'] {
        border-color: var(--color-danger);
    }
`;

/* Holds one sign, so it can give room to the numbers on phones. */
const natureField = css`
    width: clamp(4.5ch, 10vw, 12ch);
`;

const result = css`
    font-weight: var(--font-weight-bold);
    white-space: nowrap;
`;

const warning = css`
    margin: var(--space-2) 0 0;
    color: var(--color-warning);
`;
