import type { ReactNode } from 'react';
import { css, cx } from '@project-dragalge/css-in-js';

interface TwoWaySwitchProps {
    label: string;
    left: ReactNode;
    right: ReactNode;
    checked: boolean;
    small?: boolean;
    onChange: (checked: boolean) => void;
}

export function TwoWaySwitch({
    label,
    left,
    right,
    checked,
    small = false,
    onChange,
}: TwoWaySwitchProps) {
    return (
        <label className={cx(track, small && smallSize)}>
            <input
                className={thumb}
                type="checkbox"
                // biome-ignore lint/a11y/useAriaPropsForRole: the native checkbox already exposes the checked state
                role="switch"
                aria-label={label}
                checked={checked}
                onChange={(event) => onChange(event.target.checked)}
            />
            <span aria-hidden="true">{left}</span>
            <span aria-hidden="true">{right}</span>
        </label>
    );
}

// Variants only set variables. css() shares one class per declaration across
// the app, so a second class overriding a property may lose to the first.
const track = css`
    position: relative;
    display: inline-grid;
    grid-template-columns: 1fr 1fr;
    width: fit-content;
    padding: var(--switch-pad, 0.3rem);
    border: 0.1rem solid var(--color-border);
    border-radius: 999px;
    background: var(--color-surface-alt);
    cursor: pointer;
    user-select: none;
    -webkit-tap-highlight-color: transparent;

    & span {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-1);
        min-height: var(--switch-height, 3.4rem);
        padding: 0 var(--switch-space, var(--space-4));
        color: var(--color-text-muted);
        font-size: var(--switch-font, var(--font-size-sm));
        white-space: nowrap;
        transition: color var(--switch-duration, 0.2s);
    }

    & input:not(:checked) + span,
    & input:checked ~ span:last-child {
        color: var(--color-switch-thumb-text);
    }

    @media (prefers-reduced-motion: reduce) {
        --switch-duration: 0s;
    }
`;

const smallSize = css`
    --switch-pad: 0.2rem;
    --switch-height: 2.4rem;
    --switch-space: var(--space-3);
    --switch-font: var(--font-size-xs);
`;

const thumb = css`
    appearance: none;
    position: absolute;
    top: var(--switch-pad, 0.3rem);
    left: var(--switch-pad, 0.3rem);
    width: calc(50% - var(--switch-pad, 0.3rem));
    height: calc(100% - 2 * var(--switch-pad, 0.3rem));
    margin: 0;
    border-radius: 999px;
    background: var(--color-switch-thumb);
    cursor: inherit;
    transition: transform var(--switch-duration, 0.2s);

    &:checked {
        transform: translateX(100%);
    }

    &:focus-visible {
        outline: 0.2rem solid var(--color-primary);
        outline-offset: 0.5rem;
    }
`;
