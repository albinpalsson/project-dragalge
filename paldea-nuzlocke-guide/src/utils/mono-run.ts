import type { GameSettings, GameVariant } from '../db/game-db/queries';
import type { EvolutionGraph } from '../db/pokemon-data/evolution-graph';
import type { PokemonTypeCatalog } from '../db/pokemon-data/queries';
import { isLevelUpEvolution } from './advanced-rules';
import { BAN_REASON, type BanReason, toSpeciesName } from './ban-list';

type MonoRunSettings = Pick<
    GameSettings,
    'monoRunEnabled' | 'monoRunType' | 'monoRunFutureEvolutions'
>;

// Charcadet's armors are version exclusives, so each version only has one of
// its evolutions.
const VERSION_EXCLUSIVE_EVOLUTIONS: Readonly<Record<string, GameVariant>> = {
    Armarouge: 's',
    Ceruledge: 'v',
};

/**
 * Every Pokémon a mono run bans, keyed by exact name. A Pokémon of the type is
 * banned when a plain level-up evolution leaves the type, since the player
 * cannot skip it; as with the BST cap, other evolutions and form changes do
 * not count.
 */
export function getMonoRunBans(
    settings: MonoRunSettings,
    catalog: PokemonTypeCatalog,
    graph: Pick<EvolutionGraph, 'getNode'>,
    variant: string,
): ReadonlyMap<string, BanReason> | undefined {
    if (!settings.monoRunEnabled) {
        return undefined;
    }

    const typesByName = new Map(
        catalog.pokemon.map((entry) => [
            entry.name,
            [entry.primaryType, entry.secondaryType],
        ]),
    );
    const hasType = (name: string) =>
        typesByName.get(name)?.includes(settings.monoRunType) ?? false;

    const levelsOutOfType = (name: string): boolean => {
        const visited = new Set([name]);
        const pending = [name];
        while (pending.length > 0) {
            const current = pending.pop() as string;
            const currentSpecies = toSpeciesName(current);
            for (const edge of graph.getNode(current)?.nextEvolutions ?? []) {
                const next = edge.pokemonName;
                if (
                    visited.has(next) ||
                    toSpeciesName(next) === currentSpecies ||
                    !isLevelUpEvolution(edge.method)
                ) {
                    continue;
                }
                if (!hasType(next)) {
                    return true;
                }
                visited.add(next);
                pending.push(next);
            }
        }
        return false;
    };

    const evolvesIntoType = (name: string): boolean => {
        const visited = new Set([name]);
        const pending = [name];
        while (pending.length > 0) {
            const current = pending.pop() as string;
            for (const edge of graph.getNode(current)?.nextEvolutions ?? []) {
                const exclusiveTo =
                    VERSION_EXCLUSIVE_EVOLUTIONS[edge.pokemonName];
                if (
                    visited.has(edge.pokemonName) ||
                    (exclusiveTo !== undefined && exclusiveTo !== variant)
                ) {
                    continue;
                }
                if (hasType(edge.pokemonName)) {
                    return true;
                }
                visited.add(edge.pokemonName);
                pending.push(edge.pokemonName);
            }
        }
        return false;
    };

    const bans = new Map<string, BanReason>();
    for (const { name } of catalog.pokemon) {
        // Checked first, so a Pokémon that has the type cannot get back in
        // through a later stage that still has it (Larvitar through Pupitar).
        if (hasType(name)) {
            if (levelsOutOfType(name)) {
                bans.set(name, BAN_REASON.MonoRunEvolution);
            }
        } else if (
            !settings.monoRunFutureEvolutions ||
            !evolvesIntoType(name)
        ) {
            bans.set(name, BAN_REASON.MonoRun);
        }
    }
    return bans;
}

export function getMonoRunEligibleNames(
    settings: MonoRunSettings,
    catalog: PokemonTypeCatalog,
    graph: Pick<EvolutionGraph, 'getNode'>,
    variant: string,
): ReadonlySet<string> | undefined {
    const bans = getMonoRunBans(settings, catalog, graph, variant);
    if (!bans) {
        return undefined;
    }
    return new Set(
        catalog.pokemon
            .map((entry) => entry.name)
            .filter((name) => !bans.has(name)),
    );
}
