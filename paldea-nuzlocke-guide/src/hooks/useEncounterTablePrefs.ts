import { useState } from 'react';

export function useEligibleOnly() {
    return useStoredFlag(
        'paldea-nuzlocke-guide:encounter-filter',
        'eligible',
        'all',
    );
}

export function useShowRollOdds() {
    return useStoredFlag(
        'paldea-nuzlocke-guide:encounter-view',
        'odds',
        'spawns',
    );
}

function useStoredFlag(
    key: string,
    onValue: string,
    offValue: string,
): [boolean, (value: boolean) => void] {
    // Read on every render, so reopening a table picks up a choice made on
    // another one. The state only re-renders the table that changed it.
    const [, setChanges] = useState(0);

    const setFlag = (value: boolean) => {
        window.localStorage.setItem(key, value ? onValue : offValue);
        setChanges((changes) => changes + 1);
    };

    return [window.localStorage.getItem(key) === onValue, setFlag];
}
