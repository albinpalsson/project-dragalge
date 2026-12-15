import { css } from '@project-dragalge/css-in-js';
import { useState } from 'react';
import {
    type AdvancedRule,
    type AdvancedRuleKind,
    parseBstRuleValue,
} from '../utils/advanced-rules';
import {
    estimateEligible,
    formatEligibleEstimate,
} from '../utils/bst-distribution';
import { BstDistributionChart } from './BstDistributionChart';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { Modal } from './Modal';
import { RadioGroup } from './RadioGroup';
import { TextField } from './TextField';
import { Tooltip } from './Tooltip';

interface AdvancedRulesModalProps {
    applyToLines: boolean;
    onApplyToLinesChange: (applyToLines: boolean) => void;
    onApply: (rule: AdvancedRule) => void;
    onClose: () => void;
}

const KIND_OPTIONS: readonly { value: AdvancedRuleKind; label: string }[] = [
    { value: 'cap', label: 'Stronger than' },
    { value: 'floor', label: 'Weaker than' },
];

export function AdvancedRulesModal({
    applyToLines,
    onApplyToLinesChange,
    onApply,
    onClose,
}: AdvancedRulesModalProps) {
    const [kind, setKind] = useState<AdvancedRuleKind>('cap');
    const [text, setText] = useState('');
    const value = parseBstRuleValue(text);
    const summary =
        value === undefined
            ? undefined
            : formatEligibleEstimate(
                  estimateEligible({ kind, value }, applyToLines),
              );

    return (
        <Modal title="Advanced rules" className={modal} onClose={onClose}>
            <p className={intro}>
                Ban Pokémon by their base stat total (BST), the sum of their six
                base stats. Bans can make the game harder or easier.
            </p>
            <div className={linesRow}>
                <Checkbox
                    label="Apply bans to evolution lines"
                    checked={applyToLines}
                    onChange={onApplyToLinesChange}
                />
                <Tooltip
                    bubbleClassName={hintBubble}
                    content={
                        kind === 'cap'
                            ? "When on, a Pokémon is also banned if it will level up into something above the limit. Evolutions by item, stone, trade or friendship don't count, so Pikachu or Eevee can stay if you never evolve them."
                            : 'When on, a weak Pokémon stays allowed if it can evolve into something strong enough.'
                    }
                >
                    <button
                        type="button"
                        className={hintButton}
                        aria-label="How do evolution lines work?"
                    >
                        ?
                    </button>
                </Tooltip>
            </div>
            <RadioGroup
                legend="Ban Pokémon"
                value={kind}
                options={KIND_OPTIONS}
                onChange={(next) => {
                    setKind(next);
                    setText('');
                }}
                inline
            />
            <TextField
                className={bstField}
                label="Base stat total"
                type="number"
                value={text}
                onChange={setText}
                placeholder={kind === 'cap' ? 'e.g. 480' : 'e.g. 400'}
                help={summary}
                prefix={kind === 'cap' ? '>' : '<'}
            />
            <BstDistributionChart
                kind={kind}
                value={value}
                applyToLines={applyToLines}
                onSelect={(next) => setText(String(next))}
            />
            <div className={actions}>
                <Button variant="secondary" onClick={onClose}>
                    Cancel
                </Button>
                <Button
                    disabled={value === undefined}
                    onClick={() => {
                        if (value !== undefined) {
                            onApply({ kind, value });
                        }
                    }}
                >
                    Apply
                </Button>
            </div>
        </Modal>
    );
}

const modal = css`
    max-width: 48rem;
`;

const intro = css`
    margin: 0;
    color: var(--color-text-secondary);
    font-size: var(--font-size-sm);
`;

const bstField = css`
    color-scheme: dark;

    :root[data-theme='light'] & {
        color-scheme: light;
    }
`;

const linesRow = css`
    display: flex;
    align-items: center;
    gap: var(--space-1);
`;

const hintBubble = css`
    width: min(28rem, 80vw);
`;

const hintButton = css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.8rem;
    height: 1.8rem;
    padding: 0;
    border: 0.1rem solid var(--color-border);
    border-radius: 50%;
    background: transparent;
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    cursor: pointer;

    &:hover {
        border-color: var(--color-accent);
        color: var(--color-accent);
    }

    &:focus-visible {
        outline: 0.2rem solid var(--color-accent);
        outline-offset: 0.1rem;
    }
`;

const actions = css`
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
`;
