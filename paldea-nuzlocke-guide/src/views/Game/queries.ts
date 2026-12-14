import { invalidateQueries } from '@project-dragalge/server-query';
import {
    addEncounterRoll,
    type BossBattleProgressRow,
    clearBossBattleResult,
    clearEncounterRoll,
    type GameVariant,
    getGameRun,
    listBanListEntries,
    listBossBattleProgress,
    listEncounterRolls,
    setBossBattleResult,
    setEncounterPokemon,
    setEncounterRollStatus,
    setGameVariant,
    setPartySlot,
    skipEncounter,
    type UpdateGameRunSettingsInput,
    updateGameRunSettings,
} from '../../db/game-db/queries';
import {
    getBossBattleRoster,
    getLocationEncounterDetails,
    getTypeChart,
    type LocationEncounterView,
} from '../../db/pokemon-data/queries';
import {
    banListQueryKey,
    bossBattleProgressQueryKey,
    bossBattleRosterQueryKey,
    encounterRollsQueryKey,
    GAME_CARDS_QUERY_KEY,
    GAME_RUN_SNAPSHOTS_QUERY_KEY,
    GAMES_QUERY_KEY,
    gameRunQueryKey,
    locationEncountersQueryKey,
    TYPE_CHART_QUERY_KEY,
} from '../../query-keys';
import {
    type UseQueryOptions,
    useClient,
    useMutation,
    useQuery,
} from '../../server-query';
import { BAN_REASON, type BanReason } from '../../utils/ban-list';
import { isEncounterInVariant } from '../../utils/game-variant';
import { useGame } from './GameContext';

export type EncounterCandidate = LocationEncounterView & {
    banReason: BanReason | undefined;
};

export function useGameRunQuery(gameName: string) {
    return useQuery({
        queryKey: gameRunQueryKey(gameName),
        queryFn: () => getGameRun(gameName),
    });
}

export function useEncounterRollsQuery(gameName: string) {
    return useQuery({
        queryKey: encounterRollsQueryKey(gameName),
        queryFn: () => listEncounterRolls(gameName),
    });
}

export function useBanListEntriesQuery(gameName: string) {
    return useQuery({
        queryKey: banListQueryKey(gameName),
        queryFn: () => listBanListEntries(gameName),
    });
}

export function useLocationEncountersQuery(locationName: string) {
    return useQuery({
        queryKey: locationEncountersQueryKey(locationName),
        queryFn: () => getLocationEncounterDetails(locationName),
        staleTime: Infinity,
    });
}

export function useLocationEncounterCandidates(locationName: string) {
    const query = useLocationEncountersQuery(locationName);
    const game = useGame();

    if (!query.isSuccess) {
        return query;
    }

    const { encounters, ...locationDetails } = query.data;
    const allEncounters: EncounterCandidate[] = encounters.map((encounter) => ({
        ...encounter,
        banReason: isEncounterInVariant(encounter.games, game.run.variant)
            ? game.getBanReason(encounter.name)
            : game.run.variant === 's'
              ? BAN_REASON.VioletOnly
              : BAN_REASON.ScarletOnly,
    }));
    const rollableEncounters = allEncounters.filter(
        (encounter) => !encounter.banReason,
    );

    return {
        ...query,
        data: {
            ...locationDetails,
            allEncounters,
            rollableEncounters,
        },
    };
}

export function useBossBattleRosterQuery(battleName: string) {
    return useQuery({
        queryKey: bossBattleRosterQueryKey(battleName),
        queryFn: () => getBossBattleRoster(battleName),
        staleTime: Infinity,
    });
}

export function useTypeChartQuery() {
    return useQuery({
        queryKey: TYPE_CHART_QUERY_KEY,
        queryFn: () => getTypeChart(),
        staleTime: Infinity,
    });
}

export function useBossBattleProgressQuery<TSelected = BossBattleProgressRow[]>(
    gameName: string,
    options?: Pick<
        UseQueryOptions<BossBattleProgressRow[], TSelected>,
        'select'
    >,
) {
    return useQuery({
        ...options,
        queryKey: bossBattleProgressQueryKey(gameName),
        queryFn: () => listBossBattleProgress(gameName),
    });
}

function useRollMutation<TInput extends { gameName: string }, TResult>(
    mutationFn: (input: TInput) => Promise<TResult>,
) {
    const client = useClient();
    return useMutation({
        mutationFn: async (input: TInput) => {
            const result = await mutationFn(input);
            invalidateQueries(client, {
                queryKey: encounterRollsQueryKey(input.gameName),
            });
            invalidateQueries(client, { queryKey: GAME_CARDS_QUERY_KEY });
            invalidateQueries(client, {
                queryKey: GAME_RUN_SNAPSHOTS_QUERY_KEY,
            });
            return result;
        },
    });
}

export function useAddEncounterRollMutation() {
    return useRollMutation(addEncounterRoll);
}

export function useSkipEncounterMutation() {
    return useRollMutation(skipEncounter);
}

export function useSetEncounterRollStatusMutation() {
    return useRollMutation(setEncounterRollStatus);
}

export function useSetEncounterPokemonMutation() {
    return useRollMutation(setEncounterPokemon);
}

export function useSetPartySlotMutation() {
    return useRollMutation(setPartySlot);
}

export function useClearEncounterRollMutation() {
    return useRollMutation(clearEncounterRoll);
}

export function useUpdateGameRunSettingsMutation() {
    const client = useClient();
    return useMutation({
        mutationFn: async (
            input: UpdateGameRunSettingsInput & { gameName: string },
        ) => {
            await updateGameRunSettings(input);
            invalidateQueries(client, {
                queryKey: gameRunQueryKey(input.gameName),
            });
            invalidateQueries(client, {
                queryKey: banListQueryKey(input.gameName),
            });
            invalidateQueries(client, {
                queryKey: GAME_CARDS_QUERY_KEY,
            });
            invalidateQueries(client, {
                queryKey: GAME_RUN_SNAPSHOTS_QUERY_KEY,
            });
        },
    });
}

export function useSetGameVariantMutation() {
    const client = useClient();
    return useMutation({
        mutationFn: async (input: {
            gameName: string;
            variant: GameVariant;
        }) => {
            await setGameVariant(input.gameName, input.variant);
            invalidateQueries(client, { queryKey: GAMES_QUERY_KEY });
            invalidateQueries(client, {
                queryKey: gameRunQueryKey(input.gameName),
            });
            invalidateQueries(client, { queryKey: GAME_CARDS_QUERY_KEY });
            invalidateQueries(client, {
                queryKey: GAME_RUN_SNAPSHOTS_QUERY_KEY,
            });
        },
    });
}

function useBossBattleResultMutation<
    TInput extends { gameName: string },
    TResult,
>(mutationFn: (input: TInput) => Promise<TResult>) {
    const client = useClient();
    return useMutation({
        mutationFn: async (input: TInput) => {
            const result = await mutationFn(input);
            invalidateQueries(client, {
                queryKey: bossBattleProgressQueryKey(input.gameName),
            });
            // Boss results drive the game's won/lost status.
            invalidateQueries(client, { queryKey: GAMES_QUERY_KEY });
            invalidateQueries(client, {
                queryKey: gameRunQueryKey(input.gameName),
            });
            invalidateQueries(client, { queryKey: GAME_CARDS_QUERY_KEY });
            invalidateQueries(client, {
                queryKey: GAME_RUN_SNAPSHOTS_QUERY_KEY,
            });
            return result;
        },
    });
}

export function useSetBossBattleResultMutation() {
    return useBossBattleResultMutation(setBossBattleResult);
}

export function useClearBossBattleResultMutation() {
    return useBossBattleResultMutation(clearBossBattleResult);
}

export type { LocationEncounterView };
