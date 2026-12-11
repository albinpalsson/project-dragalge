import { useState } from 'react';

const STORAGE_KEY = 'paldea-nuzlocke-guide:encounter-filter';

export function useEligibleOnly(): [boolean, (value: boolean) => void] {
    // Read on every render, so reopening a table picks up a choice made on
    // another one. The state only re-renders the table that changed it.
    const [, setChanges] = useState(0);

    const setEligibleOnly = (value: boolean) => {
        window.localStorage.setItem(STORAGE_KEY, value ? 'eligible' : 'all');
        setChanges((changes) => changes + 1);
    };

    return [
        window.localStorage.getItem(STORAGE_KEY) === 'eligible',
        setEligibleOnly,
    ];
}
