import type { GameVariant } from './db/game-db/queries';

const STORAGE_KEY = 'paldea-nuzlocke-guide:game-variant';

export function getStoredGameVariant(): GameVariant | undefined {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 's' || stored === 'v' ? stored : undefined;
}

export function setStoredGameVariant(variant: GameVariant): void {
    window.localStorage.setItem(STORAGE_KEY, variant);
}
