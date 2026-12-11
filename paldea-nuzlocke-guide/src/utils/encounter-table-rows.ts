import { getEncounterGroupKey } from '../pokemon-species';
import {
    getEncounterOdds,
    type RandomizableEncounter,
    type RandomizerMode,
} from '../randomizer';
import type { BanReason, GetBanReason } from './ban-list';

interface TableRowState {
    name: string;
    banReason: BanReason | undefined;
}

export interface EncounterOddsRow extends TableRowState {
    chance: number;
}

export function selectTableRows<T extends TableRowState>(
    rows: readonly T[],
    options: { eligibleOnly: boolean; pickedGroup: string | undefined },
): (T & { isPicked: boolean })[] {
    // The picked rows stay listed: under the dupes clause a catch bans itself.
    return rows
        .map((row) => ({
            ...row,
            isPicked:
                options.pickedGroup !== undefined &&
                getEncounterGroupKey(row.name) === options.pickedGroup,
        }))
        .filter(
            (row) => !options.eligibleOnly || !row.banReason || row.isPicked,
        );
}

/**
 * One row per species group, in the order its first row appears in the
 * encounter list. A group is excluded only when every one of its rows is.
 */
export function getEncounterOddsRows(
    encounters: readonly RandomizableEncounter[],
    mode: RandomizerMode,
    getBanReason: GetBanReason = () => undefined,
): EncounterOddsRow[] {
    const rollable = encounters.filter(
        (encounter) => !getBanReason(encounter.name),
    );
    const chances = new Map(
        getEncounterOdds(rollable, mode).map((odds) => [
            odds.pokemonName,
            odds.chance,
        ]),
    );
    const rollableGroups = new Set(
        rollable.map((encounter) => getEncounterGroupKey(encounter.name)),
    );
    const rows = new Map<string, EncounterOddsRow>();
    for (const encounter of encounters) {
        const name = getEncounterGroupKey(encounter.name);
        if (!rows.has(name)) {
            rows.set(name, {
                name,
                chance: chances.get(name) ?? 0,
                banReason: rollableGroups.has(name)
                    ? undefined
                    : getBanReason(encounter.name),
            });
        }
    }
    return [...rows.values()];
}
