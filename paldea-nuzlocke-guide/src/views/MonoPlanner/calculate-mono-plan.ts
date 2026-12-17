import { STARTER_LOCATION_NAME } from '../../db/game-db/queries';
import { getEncounterGroupKey } from '../../pokemon-species';
import { getMonoRunBans } from '../../utils/mono-run';
import { STARTER_NAMES } from '../../utils/starter-choices';
import { PROGRESSION_ITEMS } from '../Game/progression/progression-items';
import { BOSS_CONFIGS, EASIEST_STARTER_BY_MONO_TYPE } from './boss-config';
import { countCatches } from './count-catches';
import { MILESTONE_KEYS, MILESTONES } from './milestone-config';
import { getUsableForms, PROGRESSION_INDEX, scoreBoss } from './plan-bosses';
import { planLocation, planStarter } from './plan-locations';
import type {
    BossStep,
    CandidateForm,
    FightLimits,
    LocationStep,
    MilestoneEntry,
    MilestoneSnapshot,
    MonoPlan,
    MonoPlanData,
    MonoPlanInputs,
    PlanContext,
    PlanState,
    PlanStep,
} from './plan-types';

/*
 * Pure mono-type difficulty calculation. It walks PROGRESSION_ITEMS once, in
 * order, and keeps the running list of encounter "slots" (one per location
 * that still has a mono-eligible Pokémon) so every boss can be scored against
 * everything obtainable before it. Every decision is recorded in the result so
 * the UI can show how a number came to be. Tera Raids are not modelled.
 *
 * Locations are planned in plan-locations.ts and bosses scored in
 * plan-bosses.ts. Boss scoring in short:
 * - Each boss Pokémon has a weight (1; Titans, the Starmobile ace and an ace
 *   that Terastallizes 2).
 * - The worst hit a candidate takes from a boss Pokémon is that Pokémon's
 *   hardest move on it (power x STAB, the ace's Tera type included, x type
 *   effectiveness), compared with its best move hitting neutrally with
 *   plain x1.5 STAB, so a Tera boost to x2 STAB counts as extra damage. The
 *   candidate "holds" when that is below 2x: nothing hits it super
 *   effectively, though a Tera boost or coverage move may hit harder than
 *   neutral, which still counts against its own hits. It is assumed to have
 *   a solid move of each of its own types, and its best hit is compared with
 *   the worst hit it takes (the boss Pokémon's Tera type defends for a Tera
 *   ace).
 *   The matchup score is 0.5 when it holds plus 0.5 when it hits at least as
 *   hard.
 * - A candidate's answer to a boss Pokémon is its matchup score, scaled down
 *   when its base stat total is below the boss team's weighted average
 *   (BASE_STAT_SCALE). Answers to each boss Pokémon add up over the
 *   candidates.
 * - Each boss Pokémon counts as covered, up to its weight, once it has
 *   1 / SURVIVAL_CHANCE^k answers, k being the boss fights before this one:
 *   enough to expect one still alive. It is never covered better than its
 *   best single answer, so weak answers do not add up to a good one. The
 *   score is the covered weight. OK needs more than RATING_SHARES.ok of the
 *   total weight, Tricky more than RATING_SHARES.tricky.
 * - A guaranteed catch adds its answers in full. An optional slot rolls one
 *   species, so each species adds its answers times its chance. With the
 *   dupes clause each evolution family counts once: a family a guaranteed
 *   slot catches adds nothing in an optional slot, and one an earlier
 *   optional slot may have caught counts by the chance it is still free, the
 *   rest of its chance going to the pool's other species.
 */

/** Every location the planner needs encounter rows for. */
export const PLANNER_LOCATION_NAMES: readonly string[] = [
    ...new Set(
        PROGRESSION_ITEMS.flatMap((item) =>
            item.kind === 'encounter' &&
            item.locationName !== STARTER_LOCATION_NAME
                ? [item.locationName]
                : [],
        ),
    ),
];

export function calculateMonoPlan(
    inputs: MonoPlanInputs,
    data: MonoPlanData,
): MonoPlan {
    const monoBans =
        getMonoRunBans(
            {
                monoRunEnabled: true,
                monoRunType: inputs.monoType,
                monoRunFutureEvolutions: inputs.futureEvolutions,
            },
            data.catalog,
            data.evolutionGraph,
            inputs.variant,
        ) ?? new Map();
    const monoEligible: ReadonlySet<string> = new Set(
        data.catalog.pokemon
            .map((entry) => entry.name)
            .filter((name) => !monoBans.has(name)),
    );
    const context: PlanContext = {
        inputs,
        data,
        typesByName: new Map(
            data.catalog.pokemon.map((entry) => [entry.name, entry]),
        ),
        monoEligible,
        multiplierCache: new Map(),
        baseStatRange: getBaseStatRange(data.baseStatTotals),
        nemonaStarter:
            inputs.nemonaStarter === 'auto'
                ? (STARTER_NAMES.find((name) => monoEligible.has(name)) ??
                  EASIEST_STARTER_BY_MONO_TYPE[inputs.monoType] ??
                  STARTER_NAMES[0])
                : inputs.nemonaStarter,
    };
    const state: PlanState = {
        slots: [],
        guaranteedPokemonNames: [],
        guaranteedSpecies: [],
    };
    const steps: PlanStep[] = [];
    let bossesBefore = 0;
    const rawMilestones = new Map<string, RawMilestone>();

    for (const item of PROGRESSION_ITEMS) {
        if (item.kind === 'encounter') {
            steps.push(
                item.locationName === STARTER_LOCATION_NAME
                    ? planStarter(context, state, item.key)
                    : planLocation(context, state, item.key, item.locationName),
            );
            continue;
        }
        if (item.kind !== 'boss') {
            continue;
        }
        const config = BOSS_CONFIGS[item.key];
        if (
            !config ||
            (config.group === 'teamStar' && !inputs.includeTeamStar)
        ) {
            continue;
        }
        const bossStep = scoreBoss(
            context,
            state,
            item.key,
            config,
            bossesBefore,
        );
        bossesBefore += 1;
        steps.push(bossStep);
        if (MILESTONE_KEYS.has(item.key)) {
            const entries = snapshotTeam(context, state, {
                levelCap: bossStep.levelCap,
                bossIndex:
                    PROGRESSION_INDEX.get(item.key) ?? Number.POSITIVE_INFINITY,
                fullyEvolved: config.fullyEvolved,
            });
            rawMilestones.set(item.key, {
                boxCount: countCatches(context, state.slots),
                entries,
            });
        }
    }

    const locations = steps.filter(
        (step): step is LocationStep => step.kind === 'location',
    );
    const bosses = steps.filter(
        (step): step is BossStep => step.kind === 'boss',
    );
    return {
        steps,
        milestones: buildMilestones(rawMilestones),
        monoEligibleCount: monoEligible.size,
        summary: {
            totalEncounters: countCatches(context, state.slots),
            bosses: bosses.length,
            ok: bosses.filter((boss) => boss.level === 'ok').length,
            orange: bosses.filter((boss) => boss.level === 'orange').length,
            red: bosses.filter((boss) => boss.level === 'red').length,
            skippedLocations: locations.filter(
                (location) => location.outcome === 'skipped',
            ).length,
            guaranteedLocations: locations.filter(
                (location) => location.outcome === 'guaranteed',
            ).length,
            optionalLocations: locations.filter(
                (location) => location.outcome === 'optional',
            ).length,
        },
    };
}

function getBaseStatRange(totals: Readonly<Record<string, number>>): {
    min: number;
    max: number;
} {
    // Entries without stats are 0 and would stretch the range.
    const values = Object.values(totals).filter((total) => total > 0);
    return {
        min: values.length > 0 ? Math.min(...values) : 0,
        max: values.length > 0 ? Math.max(...values) : 0,
    };
}

interface RawMilestone {
    boxCount: number;
    entries: MilestoneEntry[];
}

/** Picks the primary or fallback snapshot for each configured milestone. */
function buildMilestones(
    raw: ReadonlyMap<string, RawMilestone>,
): MilestoneSnapshot[] {
    return MILESTONES.map((milestone) => {
        const primary = raw.get(milestone.key);
        const fallback = milestone.fallback
            ? raw.get(milestone.fallback.key)
            : undefined;
        if (
            milestone.fallback &&
            fallback &&
            (primary?.entries.length ?? 0) <= milestone.fallback.whenAtMost
        ) {
            return {
                id: milestone.id,
                label: milestone.fallback.label,
                key: milestone.fallback.key,
                usedFallback: true,
                boxCount: fallback.boxCount,
                entries: fallback.entries,
            };
        }
        return {
            id: milestone.id,
            label: milestone.label,
            key: milestone.key,
            usedFallback: false,
            boxCount: primary?.boxCount ?? 0,
            entries: primary?.entries ?? [],
        };
    });
}

/**
 * Everything that may be on the team at a fight, one entry per Pokémon as it
 * would be fielded. A catch shows as its best form by the level cap: a form of
 * the mono type if there is one, then the furthest evolution.
 */
function snapshotTeam(
    context: PlanContext,
    state: PlanState,
    fight: FightLimits,
): MilestoneEntry[] {
    const isMono = (form: CandidateForm) =>
        form.primaryType === context.inputs.monoType ||
        form.secondaryType === context.inputs.monoType;
    const { min, max } = context.baseStatRange;
    const byForm = new Map<string, MilestoneEntry>();
    for (const slot of state.slots) {
        for (const species of slot.pool) {
            const usable = getUsableForms(context, species, fight);
            const shown = [...usable.forms, ...usable.assumedForms].reduce<
                CandidateForm | undefined
            >((best, form) => {
                if (!best) {
                    return form;
                }
                if (isMono(form) !== isMono(best)) {
                    return isMono(form) ? form : best;
                }
                return form.stage > best.stage ? form : best;
            }, undefined);
            if (!shown) {
                continue;
            }
            const formKey = getEncounterGroupKey(shown.name);
            const existing = byForm.get(formKey);
            if (existing) {
                if (!existing.locations.includes(slot.locationName)) {
                    existing.locations.push(slot.locationName);
                }
                continue;
            }
            const total = context.data.baseStatTotals[shown.name] ?? 0;
            byForm.set(formKey, {
                speciesKey: species.name,
                formName: shown.name,
                iconName: shown.name,
                // Only a single eligible starter is certain; with several the
                // player takes one of them.
                isStarter:
                    slot.locationName === STARTER_LOCATION_NAME &&
                    slot.kind === 'guaranteed',
                strength:
                    max > min
                        ? Math.min(1, Math.max(0, (total - min) / (max - min)))
                        : 0,
                primaryType: shown.primaryType,
                secondaryType: shown.secondaryType,
                locations: [slot.locationName],
            });
        }
    }
    return [...byForm.values()];
}
