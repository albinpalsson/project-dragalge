import type { LocationEncounterView } from '../db/pokemon-data/queries';
import { getEncounterGroupKey } from '../pokemon-species';
import {
    getEncounterOdds,
    randomizeEncounter,
    type RandomizerMode,
} from '../randomizer';
import { RandomizeButton } from './RandomizeButton';

interface EncounterRandomizerProps {
    encounters: LocationEncounterView[];
    randomizerMode: RandomizerMode;
    rolledName: string | undefined;
    disabled: boolean;
    onPick: (pokemonName: string) => void;
}

export function EncounterRandomizer({
    encounters,
    randomizerMode,
    rolledName,
    disabled,
    onPick,
}: EncounterRandomizerProps) {
    const randomize = () => {
        const pokemonName = randomizeEncounter(encounters, randomizerMode);
        if (!pokemonName) {
            return;
        }
        onPick(pokemonName);
    };

    const hasExistingRoll = rolledName !== undefined;
    const odds = getEncounterOdds(encounters, randomizerMode);
    const isSingleOption = odds.length === 1;
    if (
        hasExistingRoll &&
        odds.every(
            (option) =>
                option.pokemonName === getEncounterGroupKey(rolledName),
        )
    ) {
        return null;
    }

    const label = hasExistingRoll
        ? 'Re-roll'
        : isSingleOption
          ? 'Encounter'
          : 'Randomize';

    return (
        <RandomizeButton
            label={label}
            variant={hasExistingRoll ? 'secondary' : 'warm'}
            onRandomize={randomize}
            disabled={disabled}
            ariaLabel={label}
            title={label}
            instant={isSingleOption}
        />
    );
}
