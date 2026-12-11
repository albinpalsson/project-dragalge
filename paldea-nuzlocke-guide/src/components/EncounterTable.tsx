import { css, cx } from '@project-dragalge/css-in-js';
import type { LocationEncounterView } from '../db/pokemon-data/queries';
import { useEligibleOnly } from '../hooks/useEligibleOnly';
import type { EncounterRoll } from '../hooks/useEncounterRoll';
import { getEncounterGroupKey } from '../pokemon-species';
import {
    formatLevelRange,
    formatTime,
    formatWeight,
} from '../utils/encounter-formatters';
import { useGame } from '../views/Game/GameContext';
import { Button } from './Button';
import { ListIcon } from './icons';
import { TwoWaySwitch } from './TwoWaySwitch';

interface EncounterTableProps {
    expanded: boolean;
    onToggle: () => void;
    encounters: LocationEncounterView[];
    encounterRoll: EncounterRoll | undefined;
    disabled: boolean;
    onPick: (pokemonName: string) => void;
}

export function EncounterTable({
    expanded,
    onToggle,
    encounters,
    encounterRoll,
    disabled,
    onPick,
}: EncounterTableProps) {
    const { getBanReason } = useGame();
    const pickedGroup =
        encounterRoll &&
        encounterRoll.status !== 'notRolled' &&
        encounterRoll.status !== 'skipped'
            ? encounterRoll.displayName
            : undefined;
    const [eligibleOnly, setEligibleOnly] = useEligibleOnly();
    // The picked rows stay listed: under the dupes clause a catch bans itself.
    const rows = encounters
        .map((encounter, index) => ({
            key: `${encounter.name}-${encounter.subArea}-${encounter.terrain}-${index}`,
            encounter,
            banReason: getBanReason(encounter.name),
            isPicked:
                pickedGroup !== undefined &&
                getEncounterGroupKey(encounter.name) === pickedGroup,
        }))
        .filter((row) => !eligibleOnly || !row.banReason || row.isPicked);

    return (
        <div>
            <div className={cx(toggleRow, expanded && tab)}>
                <Button
                    variant="secondary"
                    className={cx(toggle, expanded && tabToggle)}
                    onClick={onToggle}
                    ariaLabel={expanded ? 'Hide encounters' : 'Show encounters'}
                >
                    <ListIcon />
                    <span>
                        {expanded ? 'Hide' : 'Show'} {encounters.length}{' '}
                        encounters
                    </span>
                    <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
                </Button>
            </div>

            {expanded && (
                <div className={tableFrame}>
                    <div className={filterRow}>
                        <TwoWaySwitch
                            small
                            label="Eligible only"
                            left="All"
                            right="Eligible"
                            checked={eligibleOnly}
                            onChange={setEligibleOnly}
                        />
                    </div>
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
                                    <th>Pick</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.length === 0 && (
                                    <tr>
                                        <td colSpan={7}>
                                            No eligible encounters here.
                                        </td>
                                    </tr>
                                )}
                                {rows.map(
                                    ({
                                        key,
                                        encounter,
                                        banReason,
                                        isPicked,
                                    }) => {
                                        const isPickDisabled =
                                            disabled || !!banReason;

                                        return (
                                            <tr
                                                key={key}
                                                className={cx(
                                                    banReason && excludedRow,
                                                    isPicked && pickedRow,
                                                )}
                                                aria-current={
                                                    isPicked
                                                        ? 'true'
                                                        : undefined
                                                }
                                                data-picked={
                                                    isPicked
                                                        ? 'true'
                                                        : undefined
                                                }
                                            >
                                                <td>
                                                    <span
                                                        className={
                                                            banReason
                                                                ? excludedName
                                                                : undefined
                                                        }
                                                    >
                                                        {encounter.name}
                                                    </span>
                                                    {banReason && (
                                                        <span
                                                            className={
                                                                exclusionReason
                                                            }
                                                        >
                                                            ({banReason})
                                                        </span>
                                                    )}
                                                </td>
                                                <td>{encounter.subArea}</td>
                                                <td>
                                                    {formatLevelRange(
                                                        encounter,
                                                    )}
                                                </td>
                                                <td>
                                                    {formatWeight(encounter)}%
                                                </td>
                                                <td>{formatTime(encounter)}</td>
                                                <td>{encounter.terrain}</td>
                                                <td>
                                                    <Button
                                                        variant="secondary"
                                                        className={pickButton}
                                                        onClick={() =>
                                                            onPick(
                                                                encounter.name,
                                                            )
                                                        }
                                                        disabled={
                                                            isPickDisabled
                                                        }
                                                        ariaLabel={`Pick ${encounter.name}`}
                                                        title={`Pick ${encounter.name}`}
                                                    >
                                                        <span aria-hidden="true">
                                                            🎣
                                                        </span>
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    },
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

const toggleRow = css`
  display: flex;
  width: fit-content;
`;

// The tab has no bottom edge, so it opens onto the column header below it.
const tab = css`
  border: 0.1rem solid var(--color-border);
  border-bottom: 0;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
`;

// Both states keep the Button's own size, which matches the other card buttons.
const toggle = css`
    gap: var(--space-2);
`;

const tabToggle = css`
    &&& {
        border: 0;
        border-radius: var(--radius-md) var(--radius-md) 0 0;
    }
`;

const tableFrame = css`
  overflow: hidden;
  border: 0.1rem solid var(--color-border);
  border-radius: 0 var(--radius-md) var(--radius-md) var(--radius-md);
`;

// Outside the scroller, so the switch stays put when the table scrolls sideways.
const filterRow = css`
  display: flex;
  padding: var(--space-2);
`;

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

const pickedRow = css`
    &&& {
        background: var(--color-picked-row);
    }
`;

const excludedRow = css`
    opacity: 0.6;
`;

const excludedName = css`
    text-decoration: line-through;
`;

const exclusionReason = css`
    display: block;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
`;
