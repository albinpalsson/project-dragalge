import { css } from '@project-dragalge/css-in-js';
import { useEffect, useMemo, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { Modal } from '../../components/Modal';
import type { GameVariant } from '../../db/game-db/queries';
import { setStoredGameVariant } from '../../game-variant-storage';
import { useBanListPresetOptions } from '../../hooks/useBanListPresetOptions';
import { usePokemonListQuery } from '../../hooks/usePokemonListQuery';
import {
    applyMonoRunRules,
    cloneSettings,
    type FullGameSettingsValue,
} from '../../utils/game-setting-presets';
import { GameSettingsPanel } from '../Home/GameSettingsPanel';
import { useGame } from './GameContext';
import { GameVariantToggle } from './GameVariantToggle';
import {
    useBanListEntriesQuery,
    useSetGameVariantMutation,
    useUpdateGameRunSettingsMutation,
} from './queries';

export function GameSettingsModal() {
    const game = useGame();
    const [isOpen, setIsOpen] = useState(false);
    const banListEntriesQuery = useBanListEntriesQuery(game.name);
    const pokemonQuery = usePokemonListQuery();
    const presets = useBanListPresetOptions();
    const updateSettingsMutation = useUpdateGameRunSettingsMutation();
    const setVariantMutation = useSetGameVariantMutation();

    const initialValue = useMemo<FullGameSettingsValue>(
        () => ({
            ...game.settings,
            banList: (banListEntriesQuery.data ?? []).map(
                (entry) => entry.pokemon_name,
            ),
        }),
        [game.settings, banListEntriesQuery.data],
    );
    const [draft, setDraft] = useState<FullGameSettingsValue>(
        cloneSettings(initialValue),
    );

    useEffect(() => {
        if (!isOpen) {
            return;
        }
        setDraft(cloneSettings(initialValue));
    }, [initialValue, isOpen]);

    const handleChange = (value: FullGameSettingsValue) => {
        const committedValue = applyMonoRunRules(value);
        setDraft(committedValue);
        const { banList, ...settings } = committedValue;
        void updateSettingsMutation.mutateAsync({
            gameName: game.name,
            settings,
            banListNames: banList,
        });
    };

    const handleVariantChange = (variant: GameVariant) => {
        setStoredGameVariant(variant);
        void setVariantMutation.mutateAsync({ gameName: game.name, variant });
    };

    return (
        <>
            <IconButton label="Game settings" onClick={() => setIsOpen(true)}>
                ⚙
            </IconButton>

            {isOpen && (
                <Modal
                    title="Game settings"
                    titleAccessory={
                        <GameVariantToggle
                            variant={game.run.variant}
                            onChange={handleVariantChange}
                        />
                    }
                    onClose={() => setIsOpen(false)}
                >
                    {banListEntriesQuery.isPending || pokemonQuery.isPending ? (
                        <p className={status}>Loading settings...</p>
                    ) : (
                        <GameSettingsPanel
                            value={draft}
                            onChange={handleChange}
                            suggestions={(pokemonQuery.data ?? []).map(
                                (pokemon) => pokemon.name,
                            )}
                            presets={presets}
                        />
                    )}
                </Modal>
            )}
        </>
    );
}

const status = css`
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
`;
