import { type EncounterRates, getEffectiveWeight } from '../randomizer';

const PEAK_DENSITY_THRESHOLD_RATIO = 0.2;
const AREA_NUMBERS: Record<string, string> = {
    One: '1',
    Two: '2',
    Three: '3',
    Four: '4',
    Five: '5',
    Six: '6',
};

export function formatLocationName(locationName: string): string {
    return locationName.replace(
        /\(Area (One|Two|Three|Four|Five|Six)\)$/,
        (_match, area: string) => `(A${AREA_NUMBERS[area]})`,
    );
}

interface EncounterGroupLevelRange {
    min: number;
    max: number;
    trimmedMin: number;
    trimmedMax: number;
}

export function formatLevelRange(encounter: {
    minLevel: number;
    maxLevel: number;
}): string {
    return formatLevelBounds(encounter.minLevel, encounter.maxLevel);
}

export function formatLevelBounds(min: number, max: number): string {
    return min === max ? String(min) : `${min}-${max}`;
}

export function formatWeight(encounter: EncounterRates): string {
    const weight = getEffectiveWeight(encounter);
    return Number.isInteger(weight) ? String(weight) : weight.toFixed(1);
}

export function formatChance(chance: number): string {
    if (chance === 0) {
        return '0%';
    }
    return chance < 0.001 ? '<0.1%' : `${(chance * 100).toFixed(1)}%`;
}

export function formatRareWeight(
    encounter: EncounterRates,
): string | undefined {
    const weight = getEffectiveWeight(encounter);
    if (weight >= 10) {
        return undefined;
    }
    return `rare (${Number.isInteger(weight) ? weight : weight.toFixed(1)}%)`;
}

export function formatTerrain(terrainKey: string): string {
    return terrainKey
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part.length > 0)
        .map((part) =>
            part
                .split('_')
                .map((word) =>
                    word.length > 0
                        ? `${word[0].toUpperCase()}${word.slice(1)}`
                        : word,
                )
                .join(' '),
        )
        .join('/');
}

export function formatSubAreaTerrain(
    pairs: { subArea: string; terrain: string }[],
): string {
    return pairs
        .map(({ subArea, terrain }) => `${subArea} (${formatTerrain(terrain)})`)
        .join(' or ');
}

export function formatTime(encounter: EncounterRates): string {
    const times = [
        ['morning', encounter.morningRate],
        ['day', encounter.dayRate],
        ['evening', encounter.eveningRate],
        ['night', encounter.nightRate],
    ]
        .filter(([, rate]) => Number(rate) > 0)
        .map(([time]) => time);
    return times.length === 4 ? 'All' : times.join('/');
}

export function formatGames(games: string): string {
    return games.toUpperCase().split('').join('/');
}

export function formatEncounterGroupLevelRange(
    encounters: { minLevel: number; maxLevel: number }[],
): string | undefined {
    const range = getEncounterGroupLevelRange(encounters);
    return range
        ? formatLevelBounds(range.trimmedMin, range.trimmedMax)
        : undefined;
}

function getEncounterGroupLevelRange(
    encounters: { minLevel: number; maxLevel: number }[],
): EncounterGroupLevelRange | undefined {
    if (encounters.length === 0) {
        return undefined;
    }
    const min = Math.min(...encounters.map((encounter) => encounter.minLevel));
    const max = Math.max(...encounters.map((encounter) => encounter.maxLevel));
    const levelProbabilities = new Array<number>(max - min + 1).fill(0);

    for (const encounter of encounters) {
        const levelCount = encounter.maxLevel - encounter.minLevel + 1;
        const probabilityPerLevel = 1 / (encounters.length * levelCount);
        for (
            let level = encounter.minLevel;
            level <= encounter.maxLevel;
            level++
        ) {
            levelProbabilities[level - min] += probabilityPerLevel;
        }
    }

    const maxDensity = Math.max(...levelProbabilities);
    const threshold = maxDensity * PEAK_DENSITY_THRESHOLD_RATIO;

    let trimmedMin = min;
    let trimmedMax = max;

    for (let index = 0; index < levelProbabilities.length; index++) {
        if (levelProbabilities[index] >= threshold) {
            trimmedMin = min + index;
            break;
        }
    }

    for (let index = levelProbabilities.length - 1; index >= 0; index--) {
        if (levelProbabilities[index] >= threshold) {
            trimmedMax = min + index;
            break;
        }
    }

    return { min, max, trimmedMin, trimmedMax };
}
