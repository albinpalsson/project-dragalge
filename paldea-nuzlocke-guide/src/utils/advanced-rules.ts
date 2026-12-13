import type { EvolutionGraph } from '../db/pokemon-data/evolution-graph';
import type { PokemonListEntry } from '../db/pokemon-data/queries';
import { toSpeciesName } from './ban-list';

export type AdvancedRuleKind = 'cap' | 'floor';

export interface AdvancedRule {
    kind: AdvancedRuleKind;
    value: number;
}

export type AdvancedRuleText = `BST over ${number}` | `BST under ${number}`;

const MIN_BST_RULE_VALUE = 100;
const MAX_BST_RULE_VALUE = 800;

const RULE_PATTERN = /^BST (over|under) (\d{1,3})$/;

export function parseAdvancedRule(entry: string): AdvancedRule | undefined {
    const match = RULE_PATTERN.exec(entry);
    if (!match) {
        return undefined;
    }
    return {
        kind: match[1] === 'over' ? 'cap' : 'floor',
        value: Number(match[2]),
    };
}

export function formatAdvancedRule(rule: AdvancedRule): AdvancedRuleText {
    return rule.kind === 'cap'
        ? `BST over ${rule.value}`
        : `BST under ${rule.value}`;
}

export function splitBanList(entries: readonly string[]): {
    names: string[];
    rules: AdvancedRule[];
} {
    const names: string[] = [];
    const rules: AdvancedRule[] = [];
    for (const entry of entries) {
        const rule = parseAdvancedRule(entry);
        if (rule) {
            rules.push(rule);
        } else {
            names.push(entry);
        }
    }
    return { names, rules };
}

export function parseBstRuleValue(text: string): number | undefined {
    const value = Number(text.trim());
    return text.trim() !== '' &&
        Number.isInteger(value) &&
        value >= MIN_BST_RULE_VALUE &&
        value <= MAX_BST_RULE_VALUE
        ? value
        : undefined;
}

// Items, stones, trades and friendship are steps a player can skip, so a cap
// rule only looks past plain level-up evolutions.
export function isLevelUpEvolution(method: string): boolean {
    return /^level \d+/i.test(method);
}

interface AdvancedRuleBansInput {
    rules: readonly AdvancedRule[];
    pokemonList: readonly PokemonListEntry[];
    graph: Pick<EvolutionGraph, 'getNode'>;
    applyToLines: boolean;
}

/**
 * Keyed by exact name, since forms (Rotom) differ in stats. With evolution
 * lines on, a cap judges a Pokémon by the strongest Pokémon it reaches through
 * level-up evolutions, and a floor by the strongest it can reach by any
 * evolution.
 */
export function getAdvancedRuleBans({
    rules,
    pokemonList,
    graph,
    applyToLines,
}: AdvancedRuleBansInput): ReadonlyMap<string, AdvancedRuleText> {
    const statsByName = new Map(
        pokemonList.map((pokemon) => [pokemon.name, pokemon.bst]),
    );
    const bans = new Map<string, AdvancedRuleText>();
    for (const [name, bst] of statsByName) {
        for (const rule of rules) {
            const judged = applyToLines
                ? getPeakBst(name, bst, statsByName, graph, rule.kind === 'cap')
                : bst;
            const banned =
                rule.kind === 'cap' ? judged > rule.value : judged < rule.value;
            if (banned) {
                bans.set(name, formatAdvancedRule(rule));
                break;
            }
        }
    }
    return bans;
}

function getPeakBst(
    name: string,
    bst: number,
    statsByName: ReadonlyMap<string, number>,
    graph: Pick<EvolutionGraph, 'getNode'>,
    levelUpOnly: boolean,
): number {
    let peak = bst;
    const visited = new Set<string>([name]);
    const pending = [name];
    while (pending.length > 0) {
        const current = pending.pop() as string;
        const currentSpecies = toSpeciesName(current);
        for (const edge of graph.getNode(current)?.nextEvolutions ?? []) {
            const next = edge.pokemonName;
            if (toSpeciesName(next) === currentSpecies || visited.has(next)) {
                continue;
            }
            if (levelUpOnly && !isLevelUpEvolution(edge.method)) {
                continue;
            }
            visited.add(next);
            peak = Math.max(peak, statsByName.get(next) ?? 0);
            pending.push(next);
        }
    }
    return peak;
}
