import { useMemo, useState, type ComponentProps } from 'react';
import { css } from '@project-dragalge/css-in-js';
import { BadgeButton } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { Select } from '../../components/Select';
import { TextField } from '../../components/TextField';
import { useBanListPresetOptions } from '../../hooks/useBanListPresetOptions';
import { usePokemonListQuery } from '../../hooks/usePokemonListQuery';
import {
    generateDefaultGameName,
    GAME_NAME_MAX_BYTES,
    type GameVariant,
} from '../../db/game-db/queries';
import {
    applyMonoRunRules,
    cloneSettings,
    getSettingsPreset,
    SETTINGS_PRESETS,
    type FullGameSettingsValue,
    type SettingsPresetKey,
} from '../../utils/game-setting-presets';
import { GameSettingsPanel } from './GameSettingsPanel';
import { useCreateGame, useGameRunSnapshotsQuery } from './queries';
import { getStorageMode } from '../../db/game-db/storage-mode';
import {
    getAnalyticsConsent,
    setAnalyticsConsent,
    track,
} from '../../analytics/analytics';
import type { AnalyticsConsent } from '../../analytics/consent';
import { ConsentStep } from '../../analytics/ConsentStep';
import {
    getStoredGameVariant,
    setStoredGameVariant,
} from '../../game-variant-storage';

interface NewGameDialogProps {
    onClose: () => void;
    onOpenGame: (gameName: string) => void;
}

export function NewGameDialog({ onClose, onOpenGame }: NewGameDialogProps) {
    const [startStep, setStartStep] = useState<
        'basics' | 'settings' | 'consent'
    >('basics');
    const [variant, setVariant] = useState<GameVariant>(
        () => getStoredGameVariant() ?? 's',
    );
    const [presetKey, setPresetKey] = useState<SettingsPresetKey>('fun');
    const [name, setName] = useState('');
    const [gameSettings, setGameSettings] = useState(() =>
        cloneSettings(getSettingsPreset('fun').defaults),
    );

    const createGame = useCreateGame();
    const storedGames = useGameRunSnapshotsQuery();
    const presets = useBanListPresetOptions();
    const pokemonQuery = usePokemonListQuery();
    const pokemon = (pokemonQuery.data ?? []).map((entry) => entry.name);

    const defaultName = useMemo(
        () => generateDefaultGameName(variant),
        [variant],
    );

    const selectVariant = (nextVariant: GameVariant) => {
        setVariant(nextVariant);
        setStoredGameVariant(nextVariant);
    };

    const selectPreset = (nextPresetKey: SettingsPresetKey) => {
        setPresetKey(nextPresetKey);
        setGameSettings(
            cloneSettings(getSettingsPreset(nextPresetKey).defaults),
        );
    };

    const createRun = async () => {
        const { banList, ...settings } = applyMonoRunRules(gameSettings);
        // Decided before creating, while the list does not include the new game.
        const isFirstCloudGame =
            getStorageMode() === 'google-drive' &&
            storedGames.data?.length === 0;
        try {
            const game = await createGame.mutateAsync({
                name: name || defaultName,
                variant,
                settings,
                banListNames: banList,
            });
            track({
                name: 'game_created',
                variant,
                randomizerMode: settings.randomizerMode,
            });
            if (isFirstCloudGame) {
                track({ name: 'first_cloud_game' });
            }
            onClose();
            onOpenGame(game.name);
        } catch {
            setStartStep('settings');
        }
    };

    const handleStart = () => {
        if (getAnalyticsConsent() === null) {
            setStartStep('consent');
            return;
        }
        void createRun();
    };

    const handleConsentChoice = (consent: AnalyticsConsent) => {
        setAnalyticsConsent(consent);
        if (consent === 'granted') {
            track({ name: 'page_view', view: 'home' });
        }
        void createRun();
    };

    return (
        <Modal title="Start New Game" onClose={onClose}>
            <div className={form}>
                {startStep === 'basics' ? (
                    <BasicsStep
                        variant={variant}
                        onVariantChange={selectVariant}
                        name={name}
                        onNameChange={setName}
                        defaultName={defaultName}
                        presetKey={presetKey}
                        onSelectPreset={selectPreset}
                        onNext={() => setStartStep('settings')}
                        onCancel={onClose}
                    />
                ) : startStep === 'settings' ? (
                    <SettingsStep
                        value={gameSettings}
                        onChange={setGameSettings}
                        suggestions={pokemon}
                        presets={presets}
                        error={createGame.error?.message}
                        disabled={createGame.isPending}
                        onBack={() => setStartStep('basics')}
                        onStart={handleStart}
                    />
                ) : (
                    <ConsentStep
                        disabled={createGame.isPending}
                        onChoice={handleConsentChoice}
                    />
                )}
            </div>
        </Modal>
    );
}

interface BasicsStepProps {
    variant: GameVariant;
    onVariantChange: (variant: GameVariant) => void;
    name: string;
    onNameChange: (name: string) => void;
    defaultName: string;
    presetKey: SettingsPresetKey;
    onSelectPreset: (presetKey: SettingsPresetKey) => void;
    onNext: () => void;
    onCancel: () => void;
}

function BasicsStep({
    variant,
    onVariantChange,
    name,
    onNameChange,
    defaultName,
    presetKey,
    onSelectPreset,
    onNext,
    onCancel,
}: BasicsStepProps) {
    return (
        <>
            <Select
                label="Version"
                value={variant}
                onChange={(v) => onVariantChange(v as GameVariant)}
                options={[
                    { value: 's', label: 'Scarlet' },
                    { value: 'v', label: 'Violet' },
                ]}
            />
            <TextField
                label="Name (optional)"
                value={name}
                placeholder={defaultName}
                onChange={onNameChange}
                maxLength={GAME_NAME_MAX_BYTES}
            />
            <div className={presetSection}>
                <h3 className={presetHeading}>Preset</h3>
                <div className={presetButtons}>
                    {SETTINGS_PRESETS.map((preset) => (
                        <BadgeButton
                            key={preset.key}
                            onClick={() => onSelectPreset(preset.key)}
                            className={
                                preset.key === presetKey
                                    ? activePreset
                                    : undefined
                            }
                            title={preset.description}
                        >
                            {preset.label}
                        </BadgeButton>
                    ))}
                </div>
                <p className={presetDescription}>
                    {getSettingsPreset(presetKey).description}
                </p>
            </div>
            <p className={mutedText}>
                You can customize every detail on the next screen, or later from
                the in-game settings (⚙) button.
            </p>
            <div className={formActions}>
                <Button onClick={onNext}>Next</Button>
                <Button variant="secondary" onClick={onCancel}>
                    Cancel
                </Button>
            </div>
        </>
    );
}

interface SettingsStepProps {
    value: FullGameSettingsValue;
    onChange: (value: FullGameSettingsValue) => void;
    suggestions: readonly string[];
    presets: ComponentProps<typeof GameSettingsPanel>['presets'];
    error?: string;
    disabled: boolean;
    onBack: () => void;
    onStart: () => void;
}

function SettingsStep({
    value,
    onChange,
    suggestions,
    presets,
    error,
    disabled,
    onBack,
    onStart,
}: SettingsStepProps) {
    return (
        <>
            <GameSettingsPanel
                value={value}
                onChange={onChange}
                suggestions={suggestions}
                presets={presets}
            />
            {error && <p className={errorText}>{error}</p>}
            <div className={settingsActions}>
                <Button variant="secondary" onClick={onBack}>
                    Back
                </Button>
                <Button disabled={disabled} onClick={onStart}>
                    Start
                </Button>
            </div>
        </>
    );
}

const form = css`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
`;

const formActions = css`
  display: flex;
  gap: var(--space-2);
`;

const settingsActions = css`
    display: flex;
    gap: var(--space-2);
    padding-top: var(--space-2);
    border-top: 0.1rem solid var(--color-border);
`;

const presetSection = css`
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
`;

const presetHeading = css`
    margin: 0;
    font-size: var(--font-size-base);
`;

const presetButtons = css`
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
`;

const activePreset = css`
    border-color: var(--color-primary);
`;

const presetDescription = css`
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
`;

const mutedText = css`
    margin: 0;
    color: var(--color-text-muted);
`;

const errorText = css`
    color: var(--color-danger);
`;
