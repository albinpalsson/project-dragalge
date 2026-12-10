import { useState } from 'react';
import { Checkbox } from '../../../../components/Checkbox';
import { EncounterCollapsedSummary } from '../../../../components/EncounterCollapsedSummary';
import { EncounterHeader } from '../../../../components/EncounterHeader';
import { EncounterTable } from '../../../../components/EncounterTable';
import { EncounterTableToggle } from '../../../../components/EncounterTableToggle';
import { ProgressionCard } from '../../../../components/ProgressionCard';
import { RollActions } from '../../../../components/RollActions';
import { RollResult } from '../../../../components/RollResult';
import { useEncounterActions } from '../../../../hooks/useEncounterActions';
import { useEncounterRoll } from '../../../../hooks/useEncounterRoll';
import { usePersistentGameState } from '../../../../hooks/usePersistentGameState';
import type { LocationEncounterView } from '../../../../db/pokemon-data/queries';
import { useGame } from '../../GameContext';
import { useLocationEncounterCandidates } from '../../queries';

const LOCATION_NAME = 'North Province (Area Two)';

const EARLY_SUB_AREAS = ['Lake', 'Bamboo Forest'];

interface NorthProvinceAreaTwoProps {
    isNext?: boolean;
}

export function NorthProvinceAreaTwo({ isNext }: NorthProvinceAreaTwoProps) {
    const game = useGame();
    const encountersQuery = useLocationEncounterCandidates(LOCATION_NAME);
    const encounterRoll = useEncounterRoll(LOCATION_NAME);
    const [includeLateAreas, setIncludeLateAreas] = usePersistentGameState(
        game.name,
        'NPA2-include-late-sub-areas',
        false,
    );
    const [isTableExpanded, setTableExpanded] = useState(false);
    const encounterActions = useEncounterActions();

    if (encountersQuery.isPending) {
        return <p>Loading {LOCATION_NAME} encounters...</p>;
    }

    if (encountersQuery.isError) {
        return (
            <p>
                Error loading {LOCATION_NAME} encounters:{' '}
                {encountersQuery.error.message}
            </p>
        );
    }

    const { allEncounters, rollableEncounters } = encountersQuery.data;
    const activeEncounters = filter(allEncounters, includeLateAreas);
    const activeRollableEncounters = filter(
        rollableEncounters,
        includeLateAreas,
    );

    return (
        <ProgressionCard
            compact
            isNext={isNext}
            ariaLabelledBy="north-province-area-two-heading"
            defaultExpanded={false}
            collapsedContent={({ expand }) => (
                <EncounterCollapsedSummary
                    locationName={LOCATION_NAME}
                    encounterRoll={encounterRoll}
                    encounters={activeEncounters}
                    isNext={isNext}
                    onExpand={expand}
                />
            )}
        >
            {({ collapse }) => (
                <>
                    <EncounterHeader
                        location={encountersQuery.data.location}
                        encounterRoll={encounterRoll}
                        encounters={activeEncounters}
                        canCollapse
                        onCollapse={collapse}
                    />
                    <Checkbox
                        label="Include plateau sub-areas (Rocky Area, Cave, Flower, Ruins)"
                        checked={includeLateAreas}
                        title="These sub-areas are on the plateau, which you can't reach until you defeat Eri or the False Dragon Titan."
                        onChange={setIncludeLateAreas}
                    />
                    <RollResult encounterRoll={encounterRoll} />
                    <RollActions
                        locationName={LOCATION_NAME}
                        encounters={activeRollableEncounters}
                    />
                    <EncounterTableToggle
                        expanded={isTableExpanded}
                        count={activeEncounters.length}
                        onToggle={() => setTableExpanded((value) => !value)}
                    />
                    {isTableExpanded && (
                        <EncounterTable
                            encounterRoll={encounterRoll}
                            encounters={activeEncounters}
                            disabled={encounterActions.isBusy}
                            onPick={(pokemonName) =>
                                encounterActions.rollEncounter(
                                    pokemonName,
                                    LOCATION_NAME,
                                )
                            }
                        />
                    )}
                </>
            )}
        </ProgressionCard>
    );
}

function filter(
    encounters: LocationEncounterView[],
    includeLateAreas: boolean,
): LocationEncounterView[] {
    return includeLateAreas
        ? encounters
        : encounters.filter((encounter) =>
              EARLY_SUB_AREAS.includes(encounter.subArea),
          );
}
