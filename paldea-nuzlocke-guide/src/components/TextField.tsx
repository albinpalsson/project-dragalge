import { css, cx } from '@project-dragalge/css-in-js';
import { useId } from 'react';

interface TextFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    type?: 'text' | 'password' | 'number';
    maxLength?: number;
    error?: string;
    help?: string;
    disabled?: boolean;
    className?: string;
    prefix?: string;
}

export function TextField({
    label,
    value,
    onChange,
    placeholder,
    type = 'text',
    maxLength,
    error,
    help,
    disabled,
    className,
    prefix,
}: TextFieldProps) {
    const message = error ?? help;
    const messageId = message ? `${label}-message` : undefined;
    const inputId = useId();
    const inputElement = (
        <input
            id={inputId}
            className={prefix ? cx(input, framedInput) : input}
            type={type}
            value={value}
            placeholder={placeholder}
            maxLength={maxLength}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={messageId}
            onChange={(e) => onChange(e.target.value)}
        />
    );

    return (
        <label className={cx(field, className)} htmlFor={inputId}>
            {label}
            {prefix ? (
                <span className={inputFrame}>
                    <span className={prefixText} aria-hidden="true">
                        {prefix}
                    </span>
                    {inputElement}
                </span>
            ) : (
                inputElement
            )}
            {message && (
                <span id={messageId} className={error ? errorText : helpText}>
                    {message}
                </span>
            )}
        </label>
    );
}

const field = css`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
`;

const input = css`
  padding: var(--space-2);
  font-size: var(--font-size-base);
  color: var(--color-text);
  background: var(--color-bg);
  border: 0.1rem solid var(--color-border);
  border-radius: var(--radius-sm);
`;

const inputFrame = css`
  display: flex;
  align-items: center;
  background: var(--color-bg);
  border: 0.1rem solid var(--color-border);
  border-radius: var(--radius-sm);

  &:focus-within {
    outline: auto;
  }
`;

const prefixText = css`
  padding-left: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-bold);
`;

const framedInput = css`
  && {
    flex: 1;
    min-width: 0;
    padding-left: var(--space-1);
    border: 0;
    background: transparent;
    outline: none;
  }
`;

const helpText = css`
    color: var(--color-text-muted);
`;

const errorText = css`
    color: var(--color-danger);
`;
