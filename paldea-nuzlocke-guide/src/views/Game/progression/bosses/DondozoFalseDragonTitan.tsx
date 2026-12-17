import type { CSSProperties } from 'react';
import { ProgressionCard } from '../../../../components/ProgressionCard';
import { ProgressionDescription } from '../../../../components/ProgressionDescription';
import {
    useBossActions,
    useBossResult,
} from '../../../../hooks/useBossActions';
import { getPokemonTypeColor } from '../../../../utils/pokemon-type-colors';
import { useBossBattleRosterQuery } from '../../queries';
import { BossCollapsedSummary } from './BossCollapsedSummary';
import { BossResultControls } from './BossResultControls';
import { BossHeader, BossRoster } from './BossRoster';
import { TITAN_BOSS_ICON } from './boss-category-icons';
import { progressionCardPattern } from './progression-card-pattern';

const LOCATION_NAME = 'Casseroya Lake';
const DISPLAY_BATTLE_NAME = 'Dondozo (False Dragon Titan)';
const BATTLE_NAME = 'Dondozo (False Dragon Titan)';
const SPECIALTY_TYPE = 'Water';

interface DondozoFalseDragonTitanProps {
    isNext?: boolean;
}

export function DondozoFalseDragonTitan({
    isNext,
}: DondozoFalseDragonTitanProps) {
    const bossActions = useBossActions();
    const rosterQuery = useBossBattleRosterQuery(BATTLE_NAME);
    const currentResult = useBossResult(BATTLE_NAME);

    if (rosterQuery.isPending) {
        return <p>Loading {LOCATION_NAME} roster...</p>;
    }
    if (rosterQuery.isError) {
        return (
            <p>
                Error loading {LOCATION_NAME} roster:{' '}
                {rosterQuery.error.message}
            </p>
        );
    }
    if (!rosterQuery.data) {
        return <p>Unable to load {BATTLE_NAME} roster</p>;
    }

    const rosterData = rosterQuery.data;
    const levelCap = Math.max(
        ...rosterData.pokemon.map((pokemon) => pokemon.level),
    );

    return (
        <ProgressionCard
            className={progressionCardPattern}
            style={
                {
                    '--progression-card-pattern-color':
                        getPokemonTypeColor(SPECIALTY_TYPE),
                } as CSSProperties
            }
            compact
            isNext={isNext}
            defaultExpanded={false}
            collapsedContent={({ expand }) => (
                <BossCollapsedSummary
                    className={progressionCardPattern}
                    battleName={DISPLAY_BATTLE_NAME}
                    locationName={LOCATION_NAME}
                    result={currentResult}
                    levelCap={levelCap}
                    isNext={isNext}
                    onExpand={expand}
                    icon={TITAN_BOSS_ICON}
                />
            )}
        >
            {({ collapse }) => (
                <>
                    <BossHeader
                        locationName={LOCATION_NAME}
                        displayBattleName={DISPLAY_BATTLE_NAME}
                        levelCap={levelCap}
                        onCollapse={collapse}
                        currentResult={currentResult}
                        icon={TITAN_BOSS_ICON}
                    />
                    <ProgressionDescription>
                        This battle has <strong>three phases</strong>. First,
                        you face Dondozo alone at its base strength. When it's
                        defeated it flees, and the next phase starts only once
                        you chase it down, so{' '}
                        <strong>you can heal your party in between</strong>. In
                        the second phase Dondozo has{' '}
                        <strong>twice as much HP</strong>, and Arven joins you
                        with his Greedent. Right after Dondozo is defeated,
                        Titan Tatsugiri appears for the final phase, also with
                        doubled HP. Your party is healed and your Tera Orb is
                        restored before this phase starts.
                    </ProgressionDescription>
                    <BossResultControls
                        currentResult={currentResult}
                        onResolve={(result) =>
                            bossActions.resolveBattle(BATTLE_NAME, result)
                        }
                        onClear={() => bossActions.clearBattle(BATTLE_NAME)}
                        isBusy={bossActions.isBusy}
                    />
                    <BossRoster roster={rosterData} iconSize="lg" zoomedIcon />
                </>
            )}
        </ProgressionCard>
    );
}
