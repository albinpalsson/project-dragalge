import { getEvolutionGraph } from '../db/pokemon-data/evolution-graph';
import { EVOLUTION_GRAPH_QUERY_KEY } from '../query-keys';
import { useQuery } from '../server-query';

export function useEvolutionGraphQuery(options: { enabled?: boolean } = {}) {
    return useQuery({
        queryKey: EVOLUTION_GRAPH_QUERY_KEY,
        queryFn: getEvolutionGraph,
        staleTime: Infinity,
        enabled: options.enabled,
    });
}
