import { css } from '@project-dragalge/css-in-js';
import type { ComponentProps } from 'react';
import { Checkbox } from './Checkbox';

type LocationFilterCheckboxProps = Omit<
    ComponentProps<typeof Checkbox>,
    'className'
>;

export function LocationFilterCheckbox(props: LocationFilterCheckboxProps) {
    return <Checkbox {...props} className={padded} />;
}

const padded = css`
    padding-block: var(--space-1);
`;
