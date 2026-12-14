import { css, cx } from '@project-dragalge/css-in-js';
import type { ReactNode } from 'react';
import type { BanReason } from '../utils/ban-list';
import {
    formatChance,
    formatLevelRange,
    formatTime,
    formatWeight,
} from '../utils/encounter-formatters';
import {
    getEncounterOddsRows,
    selectTableRows,
} from '../utils/encounter-table-rows';
import { useGame } from '../views/Game/GameContext';
import type { EncounterCandidate } from '../views/Game/queries';
import { Button } from './Button';

interface EncounterViewProps {
    encounters: EncounterCandidate[];
    pickedGroup: string | undefined;
    eligibleOnly: boolean;
    disabled: boolean;
    onPick: (pokemonName: string) => void;
}

export function EncounterSpawnTable({
    encounters,
    pickedGroup,
    eligibleOnly,
    disabled,
    onPick,
}: EncounterViewProps) {
    const rows = selectTableRows(
        encounters.map((encounter, index) => ({
            key: `${encounter.name}-${encounter.subArea}-${encounter.terrain}-${index}`,
            name: encounter.name,
            encounter,
            banReason: encounter.banReason,
        })),
        { eligibleOnly, pickedGroup },
    );

    return (
        <div className={tableWrap}>
            <table className={table}>
                <thead>
                    <tr>
                        <th>Pokemon</th>
                        <th>Sub-area</th>
                        <th>Levels</th>
                        <th>Spawn rate</th>
                        <th>Time</th>
                        <th>Terrain</th>
                        <th className={cx(pickColumn, pickHeader)}>Pick</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 && <EmptyRow colSpan={7} />}
                    {rows.map(
                        ({ key, name, encounter, banReason, isPicked }) => (
                            <EncounterRow
                                key={key}
                                banned={!!banReason}
                                isPicked={isPicked}
                            >
                                <PokemonCell
                                    name={name}
                                    banReason={banReason}
                                />
                                <td>{encounter.subArea}</td>
                                <td>{formatLevelRange(encounter)}</td>
                                <td>{formatWeight(encounter)}%</td>
                                <td>{formatTime(encounter)}</td>
                                <td>{encounter.terrain}</td>
                                <PickCell
                                    name={name}
                                    isPicked={isPicked}
                                    disabled={disabled}
                                    onPick={onPick}
                                />
                            </EncounterRow>
                        ),
                    )}
                </tbody>
            </table>
        </div>
    );
}

export function EncounterOddsTable({
    encounters,
    pickedGroup,
    eligibleOnly,
    disabled,
    onPick,
}: EncounterViewProps) {
    const { randomizerMode } = useGame();
    const rows = selectTableRows(
        getEncounterOddsRows(encounters, randomizerMode),
        { eligibleOnly, pickedGroup },
    );

    return (
        <div className={tableWrap}>
            <table className={table}>
                <thead>
                    <tr>
                        <th>Pokemon</th>
                        <th>Roll chance</th>
                        <th className={cx(pickColumn, pickHeader)}>Pick</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 && <EmptyRow colSpan={3} />}
                    {rows.map(({ name, chance, banReason, isPicked }) => (
                        <EncounterRow
                            key={name}
                            banned={!!banReason}
                            isPicked={isPicked}
                        >
                            <PokemonCell name={name} banReason={banReason} />
                            <td>{banReason ? '—' : formatChance(chance)}</td>
                            <PickCell
                                name={name}
                                isPicked={isPicked}
                                disabled={disabled}
                                onPick={onPick}
                            />
                        </EncounterRow>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

interface EncounterRowProps {
    banned: boolean;
    isPicked: boolean;
    children: ReactNode;
}

function EncounterRow({ banned, isPicked, children }: EncounterRowProps) {
    return (
        <tr
            className={cx(banned && excludedRow, isPicked && pickedRow)}
            aria-current={isPicked ? 'true' : undefined}
            data-picked={isPicked ? 'true' : undefined}
        >
            {children}
        </tr>
    );
}

function EmptyRow({ colSpan }: { colSpan: number }) {
    return (
        <tr>
            <td colSpan={colSpan}>No eligible encounters here.</td>
        </tr>
    );
}

interface PokemonCellProps {
    name: string;
    banReason: BanReason | undefined;
}

function PokemonCell({ name, banReason }: PokemonCellProps) {
    return (
        <td>
            <span className={banReason ? excludedName : undefined}>{name}</span>
            {banReason && (
                <span className={exclusionReason}>({banReason})</span>
            )}
        </td>
    );
}

interface PickCellProps {
    name: string;
    isPicked: boolean;
    disabled: boolean;
    onPick: (pokemonName: string) => void;
}

function PickCell({ name, isPicked, disabled, onPick }: PickCellProps) {
    return (
        <td className={pickColumn}>
            <Button
                variant="secondary"
                className={pickButton}
                onClick={() => onPick(name)}
                disabled={disabled || isPicked}
                ariaLabel={`Pick ${name}`}
                title={isPicked ? 'Already picked' : `Pick ${name}`}
            >
                <span aria-hidden="true">🎣</span>
            </Button>
        </td>
    );
}

const tableWrap = css`
  overflow-x: auto;
`;

const table = css`
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-size-sm);

  th,
  td {
    padding: var(--space-1) var(--space-2);
    border-bottom: 0.1rem solid var(--color-border);
    text-align: left;
    white-space: nowrap;
  }

  th {
    padding-top: var(--space-2);
    padding-bottom: var(--space-2);
    background: var(--color-table-head);
    color: var(--color-text);
    font-weight: var(--font-weight-bold);
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }

  tbody tr:nth-child(odd) {
    background: var(--color-surface-alt);
  }
`;

const pickedRow = css`
    &&& {
        background: var(--color-picked-row);
    }
`;

const excludedRow = css`
    opacity: 0.6;
`;

const pickColumn = css`
    && {
        text-align: right;
    }
`;

const pickHeader = css`
    && {
        padding-right: var(--space-3);
    }
`;

const pickButton = css`
    && {
        padding: var(--space-1) var(--space-2);
        font-size: var(--font-size-sm);
    }

    span {
        filter: grayscale(1);
    }

    &:hover:not(:disabled) span,
    &:focus-visible span {
        filter: none;
    }
`;

const excludedName = css`
    text-decoration: line-through;
`;

const exclusionReason = css`
    display: block;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
`;
