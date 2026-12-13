import type {
    EvolutionGraph,
    EvolutionGraphNode,
} from '../../db/pokemon-data/evolution-graph';
import type { PokemonTypeCatalog } from '../../db/pokemon-data/queries';

/**
 * Evolutions the base game does not offer: their items (Peat Block,
 * Black Augurite), moves (Psyshield Bash) or apples (Syrupy Apple) are DLC-only.
 * They stay in the Pokémon DB, but the planner models the base game.
 */
const NOT_IN_BASE_GAME = new Set([
    'Ursaluna',
    'Kleavor',
    'Wyrdeer',
    'Dipplin',
    'Hydrapple',
]);

export function withoutDlcPokemon(
    catalog: PokemonTypeCatalog,
): PokemonTypeCatalog {
    return {
        pokemon: catalog.pokemon.filter(
            (entry) => !NOT_IN_BASE_GAME.has(entry.name),
        ),
    };
}

export function withoutDlcEvolutions(graph: EvolutionGraph): EvolutionGraph {
    const nodes = new Map<string, EvolutionGraphNode | undefined>();
    const getNode = (pokemonName: string) => {
        if (!nodes.has(pokemonName)) {
            const node = graph.getNode(pokemonName);
            nodes.set(
                pokemonName,
                node && {
                    ...node,
                    nextEvolutions: node.nextEvolutions.filter(
                        (edge) => !NOT_IN_BASE_GAME.has(edge.pokemonName),
                    ),
                },
            );
        }
        return nodes.get(pokemonName);
    };
    return { ...graph, getNode };
}
