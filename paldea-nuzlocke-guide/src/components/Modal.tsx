import { css, cx } from '@project-dragalge/css-in-js';
import { type ReactNode, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';

interface ModalProps {
    title?: string;
    // Shown right after the title, outside the dialog's accessible name.
    titleAccessory?: ReactNode;
    onClose?: () => void;
    children: ReactNode;
    className?: string;
    dismissMode?: 'any' | 'closeButton' | 'none';
}

// Open modals in mount order; only the last one reacts to Escape.
const openModalIds: string[] = [];
// Body overflow to restore once the last modal closes (the body is scroll-locked meanwhile).
let previousBodyOverflow = '';

export function Modal({
    title,
    titleAccessory,
    onClose,
    children,
    className,
    dismissMode = 'any',
}: ModalProps) {
    const titleId = useId();
    const heading = title && <h2 id={titleId}>{title}</h2>;
    const modalId = useId();
    useEffect(() => {
        if (openModalIds.length === 0) {
            previousBodyOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
        }
        openModalIds.push(modalId);
        return () => {
            openModalIds.splice(openModalIds.indexOf(modalId), 1);
            if (openModalIds.length === 0) {
                document.body.style.overflow = previousBodyOverflow;
            }
        };
    }, [modalId]);
    useEffect(() => {
        if (dismissMode !== 'any' || !onClose) {
            return;
        }
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && openModalIds.at(-1) === modalId) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose, dismissMode, modalId]);

    const handleOverlayClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose?.();
        }
    };

    return createPortal(
        // biome-ignore lint/a11y/noStaticElementInteractions: Only the default mode enables overlay interaction.
        <div
            className={overlay}
            onClick={dismissMode === 'any' ? handleOverlayClick : undefined}
            role={dismissMode === 'any' ? 'button' : undefined}
            tabIndex={dismissMode === 'any' ? 0 : undefined}
            onKeyDown={
                dismissMode === 'any'
                    ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                              handleOverlayClick(
                                  e as unknown as React.MouseEvent<HTMLDivElement>,
                              );
                          }
                      }
                    : undefined
            }
        >
            <div
                className={cx(panel, className)}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title ? titleId : undefined}
            >
                <div className={header}>
                    {titleAccessory ? (
                        <div className={titleGroup}>
                            {heading}
                            {titleAccessory}
                        </div>
                    ) : (
                        heading
                    )}
                    {dismissMode !== 'none' && onClose && (
                        <button
                            type="button"
                            className={closeButton}
                            onClick={onClose}
                            aria-label="Close dialog"
                        >
                            ✕
                        </button>
                    )}
                </div>
                {children}
            </div>
        </div>,
        document.body,
    );
}

const overlay = css`
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  padding: var(--space-3);
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(0.4rem);
  z-index: 1000;
`;

const panel = css`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 90vw;
  max-width: 40rem;
  max-height: calc(100vh - 2 * var(--space-3));
  max-height: calc(100dvh - 2 * var(--space-3));
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: var(--space-4);
  background: var(--color-surface);
  border: 0.1rem solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
`;

const header = css`
    position: sticky;
    top: calc(-1 * var(--space-4));
    z-index: 1;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-3);
    margin: -0.5rem;
    padding: 0.5rem;
    background: var(--color-surface);

  h2 {
        margin: 0;
  }
`;

const titleGroup = css`
    display: flex;
    align-items: center;
    gap: var(--space-2);
`;

const closeButton = css`
  flex-shrink: 0;
  width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text);
  font-size: var(--font-size-lg);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;

  &:hover {
    background: var(--color-hover-overlay);
  }
`;
