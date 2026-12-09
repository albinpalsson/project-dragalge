import { css } from '@project-dragalge/css-in-js';
import { useState } from 'react';
import { PokemonAutocomplete } from '../../components/PokemonAutocomplete';
import { PokemonIcon } from '../../components/PokemonIcon';
import { TextField } from '../../components/TextField';
import { usePokemonListQuery } from '../../hooks/usePokemonListQuery';
import type { NatureMark } from '../../utils/iv-calculator';
import { usePokemonQuery } from '../Game/Box/queries';
import { IvStatTable } from './IvStatTable';
import {
    emptyRows,
    type IvCalculatorInputs,
    loadIvCalculatorInputs,
    STAT_KEYS,
    type StatKey,
    type StatRowInputs,
    saveIvCalculatorInputs,
} from './iv-calculator-storage';

export function IvCalculator() {
    const [inputs, setInputs] = useState(loadIvCalculatorInputs);
    const pokemonList = usePokemonListQuery();
    const pokemon = usePokemonQuery(inputs.pokemonName);

    const update = (next: IvCalculatorInputs) => {
        setInputs(next);
        saveIvCalculatorInputs(next);
    };

    const selectPokemon = (pokemonName: string) => {
        if (pokemonName === inputs.pokemonName) {
            return;
        }
        update({ ...inputs, pokemonName, rows: emptyRows() });
    };

    const changeRow = (stat: StatKey, change: Partial<StatRowInputs>) => {
        const rows = { ...inputs.rows };
        rows[stat] = { ...rows[stat], ...change };
        update({ ...inputs, rows });
    };

    // A nature raises one stat and lowers one, so a mark moves between rows.
    const changeNature = (stat: StatKey, nature: NatureMark) => {
        const rows = { ...inputs.rows };
        for (const key of STAT_KEYS) {
            if (nature !== 'none' && rows[key].nature === nature) {
                rows[key] = { ...rows[key], nature: 'none' };
            }
        }
        rows[stat] = { ...rows[stat], nature };
        update({ ...inputs, rows });
    };

    const level = Number(inputs.level);
    const isLevelValid = Number.isInteger(level) && level >= 1 && level <= 100;

    return (
        <section className={page}>
            <h2>IV calculator</h2>

            <div className={intro}>
                <p>
                    This tool is for min-maxing. You don&apos;t need it to
                    finish a normal playthrough or Nuzlocke.
                </p>
                <p>
                    Pokémon of the same species and level can have different
                    stats. <strong>IVs</strong> are hidden values from 0 to 31
                    that a Pokémon is born with, <strong>EVs</strong> are bonus
                    points from battles and items, and its{' '}
                    <strong>nature</strong> raises one stat and lowers another.
                    Choose a Pokémon and its level, then type in the stats shown
                    on its summary screen in your game to see which IVs fit.
                </p>
            </div>

            <div className={pickers}>
                <div className={pokemonPicker}>
                    <PokemonAutocomplete
                        label="Pokémon"
                        suggestions={(pokemonList.data ?? []).map(
                            (entry) => entry.name,
                        )}
                        onAdd={selectPokemon}
                    />
                </div>
                <TextField
                    className={levelField}
                    label="Level"
                    type="number"
                    value={inputs.level}
                    error={isLevelValid ? undefined : '1 to 100'}
                    onChange={(value) => update({ ...inputs, level: value })}
                />
            </div>

            <h3 className={identity}>
                <PokemonIcon
                    name={inputs.pokemonName}
                    alt=""
                    size="md"
                    zoomed
                />
                {inputs.pokemonName}
            </h3>
            {pokemon.data && (
                <IvStatTable
                    baseStats={pokemon.data.baseStats}
                    level={isLevelValid ? level : undefined}
                    rows={inputs.rows}
                    onChangeRow={changeRow}
                    onChangeNature={changeNature}
                />
            )}
        </section>
    );
}

const page = css`
    width: 100%;
    max-width: 60rem;

    h2 {
        margin: 0 0 var(--space-4);
    }
`;

const intro = css`
    color: var(--color-text-secondary);

    p {
        margin: 0 0 var(--space-3);
    }
`;

const pickers = css`
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    margin-top: var(--space-5);
`;

const pokemonPicker = css`
    flex: 1;
    min-width: 0;
`;

const levelField = css`
    width: 8rem;
    color-scheme: dark;

    :root[data-theme='light'] & {
        color-scheme: light;
    }

    input {
        width: 100%;
    }
`;

const identity = css`
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: var(--space-4) 0 var(--space-2);
    font-size: var(--font-size-lg);
`;
