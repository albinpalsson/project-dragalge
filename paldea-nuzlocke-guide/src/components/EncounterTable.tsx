import { css, cx } from '@project-dragalge/css-in-js';
import type { EncounterRoll } from '../hooks/useEncounterRoll';
import {
    useEligibleOnly,
    useShowRollOdds,
} from '../hooks/useEncounterTablePrefs';
import type { EncounterCandidate } from '../views/Game/queries';
import { Button } from './Button';
import { EncounterOddsTable, EncounterSpawnTable } from './EncounterTableViews';
import { ListIcon } from './icons';
import { TwoWaySwitch } from './TwoWaySwitch';

interface EncounterTableProps {
    expanded: boolean;
    onToggle: () => void;
    encounters: EncounterCandidate[];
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
    const pickedGroup =
        encounterRoll &&
        encounterRoll.status !== 'notRolled' &&
        encounterRoll.status !== 'skipped'
            ? encounterRoll.displayName
            : undefined;
    const [eligibleOnly, setEligibleOnly] = useEligibleOnly();
    const [showRollOdds, setShowRollOdds] = useShowRollOdds();
    const View = showRollOdds ? EncounterOddsTable : EncounterSpawnTable;

    return (
        <div className={section}>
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
                    <div className={switchRow}>
                        <TwoWaySwitch
                            small
                            label="Eligible only"
                            left="All"
                            right="Eligible"
                            checked={eligibleOnly}
                            onChange={setEligibleOnly}
                        />
                        <TwoWaySwitch
                            small
                            label="Show roll odds"
                            left="Spawns"
                            right="Odds"
                            checked={showRollOdds}
                            onChange={setShowRollOdds}
                        />
                    </div>
                    <View
                        encounters={encounters}
                        pickedGroup={pickedGroup}
                        eligibleOnly={eligibleOnly}
                        disabled={disabled}
                        onPick={onPick}
                    />
                </div>
            )}
        </div>
    );
}

const section = css`
  padding-top: var(--space-2);
`;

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

// Outside the scroller, so the switches stay put when a table scrolls sideways.
const switchRow = css`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: var(--space-2);
`;
