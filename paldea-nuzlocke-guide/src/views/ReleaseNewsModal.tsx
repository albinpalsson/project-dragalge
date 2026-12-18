import { css } from '@project-dragalge/css-in-js';
import type { ReleaseNewsDismissal } from '../analytics/events';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import type { ReleaseNews } from '../release-news';
import type { ActiveView } from '../router';

interface ReleaseNewsModalProps {
    news: readonly ReleaseNews[];
    // Called with the highest number shown when the popup is dismissed in any way.
    onAcknowledge: (newsNumber: number, via: ReleaseNewsDismissal) => void;
    onNavigate: (view: ActiveView) => void;
}

// Shows all pending news at once: acknowledging the highest number retires
// everything below it, so nothing may be held back for later.
export function ReleaseNewsModal({
    news,
    onAcknowledge,
    onNavigate,
}: ReleaseNewsModalProps) {
    const shownThrough = Math.max(...news.map((item) => item.number));
    const dismiss = (via: ReleaseNewsDismissal) =>
        onAcknowledge(shownThrough, via);
    const openView = (view: ActiveView) => {
        dismiss('action');
        onNavigate(view);
    };

    return (
        <Modal title="What's new" onClose={() => dismiss('close')}>
            <div className={content}>
                {news.map(({ number, date, title, Body }) => (
                    <section
                        key={number}
                        className={newsItem}
                        aria-labelledby={`release-news-${number}`}
                    >
                        <h3 id={`release-news-${number}`}>
                            {date}: {title}
                        </h3>
                        <Body openView={openView} />
                    </section>
                ))}
                <Button
                    className={gotIt}
                    onClick={() => dismiss('acknowledge')}
                >
                    Got it
                </Button>
            </div>
        </Modal>
    );
}

const content = css`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding: var(--space-2);
`;

// Bodies are plain markup and take their spacing and colours from here.
const newsItem = css`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  color: var(--color-text-secondary);

  h3,
  h4,
  p,
  ul,
  details {
    margin: 0;
  }

  ul {
    padding-left: var(--space-5);
  }

  li + li,
  h4 + ul {
    margin-top: var(--space-1);
  }

  /* Quieter than the modal title, but set off from the text below it: body
     size in the full text colour, over paragraphs in the secondary colour. */
  h3 {
    font-size: var(--font-size-base);
    font-weight: var(--font-weight-bold);
    color: var(--color-text);
  }

  h4 {
    margin-top: var(--space-3);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-bold);
    color: var(--color-text);
  }

  summary {
    cursor: pointer;
    color: var(--color-text);
  }
`;

const gotIt = css`
  align-self: flex-end;
`;
