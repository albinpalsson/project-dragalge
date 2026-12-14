import { css, cx } from '@project-dragalge/css-in-js';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import type { GameVariant } from '../../db/game-db/queries';

const OPEN_AFTER_PRESS_MS = 3000;

interface GameVariantToggleProps {
    variant: string;
    onChange: (variant: GameVariant) => void;
}

export function GameVariantToggle({
    variant,
    onChange,
}: GameVariantToggleProps) {
    const [pressCount, setPressCount] = useState(0);
    const isViolet = variant === 'v';
    const name = isViolet ? 'Violet' : 'Scarlet';
    const otherName = isViolet ? 'Scarlet' : 'Violet';

    useEffect(() => {
        if (pressCount === 0) {
            return;
        }
        const timeout = setTimeout(() => setPressCount(0), OPEN_AFTER_PRESS_MS);
        return () => clearTimeout(timeout);
    }, [pressCount]);

    return (
        <Button
            variant="secondary"
            className={cx(
                toggle,
                isViolet ? violet : scarlet,
                pressCount > 0 && open,
            )}
            title={`Switch to ${otherName}`}
            ariaLabel={`${name}. Click to switch to ${otherName}`}
            onClick={() => {
                setPressCount((count) => count + 1);
                onChange(isViolet ? 's' : 'v');
            }}
        >
            <span className={label}>
                {name[0]}
                <span className={rest}>{name.slice(1)}</span>
            </span>
        </Button>
    );
}

const toggle = css`
    && {
        flex-shrink: 0;
        min-width: 2.8rem;
        height: 2.8rem;
        padding: 0 var(--space-2);
        font-size: var(--font-size-sm);
    }

    @media (hover: hover) {
        --hover-display: inline;
        --hover-color: var(--version-color);
    }

    &:hover {
        --rest-display: var(--hover-display);
        --rest-color: var(--hover-color);
    }

    &:focus-visible {
        --rest-display: inline;
        --rest-color: var(--version-color);
    }
`;

const open = css`
    --pressed-display: inline;
    --pressed-color: var(--version-color);
`;

const label = css`
    color: var(
        --pressed-color,
        var(
            --rest-color,
            color-mix(in srgb, var(--version-color) 55%, var(--color-text-muted))
        )
    );
`;

const rest = css`
    display: var(--pressed-display, var(--rest-display, none));
`;

const scarlet = css`
    --version-color: var(--color-game-scarlet);
`;

const violet = css`
    --version-color: var(--color-game-violet);
`;
