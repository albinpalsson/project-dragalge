import {
    lazy,
    Suspense,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { css, cx } from '@project-dragalge/css-in-js';
import { Drawer } from '../components/Drawer';
import { HeaderSlotContext } from '../components/HeaderSlotContext';
import { IconLink } from '../components/IconLink';
import { GithubIcon, MailIcon } from '../components/icons';
import { GITHUB_REPO_URL, buildMailto } from '../contact';
import { AppHeader } from './AppHeader';
import { Friendship } from './Friendship';
import { Home } from './Home/Home';
import { RandomizerModes } from './RandomizerModes';
import { GoogleLoginModal } from './GoogleLoginModal';
import { ReleaseNewsModal } from './ReleaseNewsModal';
import { ThemeToggle } from './ThemeToggle';
import { getStorageMode } from '../db/game-db/storage-mode';
import { useGoogleSession } from '../hooks/useGoogleSession';
import { useImportDataFromHash } from '../hooks/useImportDataFromHash';
import { useViewNavigation } from '../hooks/useViewNavigation';
import { useReleaseNews } from '../hooks/useReleaseNews';
import { track } from '../analytics/analytics';
import { APP_VERSION } from '../analytics/config';

// Home stays static: it is the landing view. Game and MonoPlanner are their
// own chunks; About, Licenses and IvCalculator share one chunk through a
// single import() target. Friendship and RandomizerModes stay static: their
// guides are also used from main-bundle and Game code, so lazy-loading them
// would move almost nothing.
const Game = lazy(() =>
    import('./Game/Game').then((module) => ({ default: module.Game })),
);
const About = lazy(() =>
    import('./secondary-views').then((module) => ({ default: module.About })),
);
const Licenses = lazy(() =>
    import('./secondary-views').then((module) => ({
        default: module.Licenses,
    })),
);
const IvCalculator = lazy(() =>
    import('./secondary-views').then((module) => ({
        default: module.IvCalculator,
    })),
);
const MonoPlanner = lazy(() =>
    import('./MonoPlanner/MonoPlanner').then((module) => ({
        default: module.MonoPlanner,
    })),
);

export function App() {
    const { pendingNews, acknowledgeThrough } = useReleaseNews();
    const { importData } = useImportDataFromHash();
    const [isMenuOpen, setMenuOpen] = useState(false);
    const isSignedInToGoogle = useGoogleSession();
    const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
    const { activeView, navigate } = useViewNavigation({
        onViewChange: () => setMenuOpen(false),
        startAtHome: importData !== undefined,
    });
    const activeViewKey =
        activeView.view === 'game'
            ? `${activeView.view}:${activeView.gameName}`
            : activeView.view;
    const previousActiveViewKey = useRef(activeViewKey);

    useEffect(() => {
        if (previousActiveViewKey.current !== activeViewKey) {
            window.scrollTo(0, 0);
            previousActiveViewKey.current = activeViewKey;
        }
    }, [activeViewKey]);

    useEffect(() => {
        track({ name: 'page_view', view: activeView.view });
    }, [activeView.view]);

    return (
        <>
            <AppHeader
                onBack={
                    activeView.view === 'game'
                        ? () => navigate({ view: 'home' })
                        : undefined
                }
                onOpenMenu={() => setMenuOpen(true)}
                showTitle={activeView.view !== 'game'}
                slotRef={setHeaderSlot}
            />

            {isMenuOpen && (
                <Drawer
                    title="Menu"
                    headerAction={<ThemeToggle />}
                    onClose={() => setMenuOpen(false)}
                >
                    <nav className={menuNav}>
                        <MenuLink
                            isCurrent={activeView.view === 'home'}
                            onClick={() => navigate({ view: 'home' })}
                        >
                            Home
                        </MenuLink>
                        <MenuLink
                            isCurrent={activeView.view === 'about'}
                            onClick={() => navigate({ view: 'about' })}
                        >
                            About
                        </MenuLink>
                        <MenuLink
                            isCurrent={activeView.view === 'licenses'}
                            onClick={() => navigate({ view: 'licenses' })}
                        >
                            Licenses &amp; Notices
                        </MenuLink>
                        <hr className={menuDivider} />
                        <MenuLink
                            secondary
                            isCurrent={activeView.view === 'randomizerModes'}
                            onClick={() =>
                                navigate({ view: 'randomizerModes' })
                            }
                        >
                            Randomizer modes
                        </MenuLink>
                        <MenuLink
                            secondary
                            isCurrent={activeView.view === 'friendship'}
                            onClick={() => navigate({ view: 'friendship' })}
                        >
                            Friendship mechanics
                        </MenuLink>
                        <MenuLink
                            secondary
                            isCurrent={activeView.view === 'ivCalculator'}
                            onClick={() => navigate({ view: 'ivCalculator' })}
                        >
                            IV calculator
                        </MenuLink>
                        <MenuLink
                            secondary
                            isCurrent={activeView.view === 'monoPlanner'}
                            onClick={() => navigate({ view: 'monoPlanner' })}
                        >
                            Mono type planner
                        </MenuLink>
                    </nav>
                    <div className={menuFooter}>
                        <span className={menuVersion}>{APP_VERSION}</span>
                        <div className={menuFooterIcons}>
                            <IconLink
                                label="GitHub repository"
                                href={GITHUB_REPO_URL}
                                external
                            >
                                <GithubIcon />
                            </IconLink>
                            <IconLink
                                label="Email feedback"
                                href={buildMailto(
                                    'Paldea Nuzlocke Guide feedback',
                                )}
                            >
                                <MailIcon />
                            </IconLink>
                        </div>
                    </div>
                </Drawer>
            )}

            {/* Games kept in Google Drive need a sign-in at startup and again
                when Google's short-lived access lapses, in any view. */}
            {getStorageMode() === 'google-drive' && !isSignedInToGoogle && (
                <GoogleLoginModal />
            )}

            {/* After the sign-in modal, so it opens on top of it: the sign-in
                can't be dismissed, but this can. */}
            {pendingNews.length > 0 && (
                <ReleaseNewsModal
                    news={pendingNews}
                    onAcknowledge={(newsNumber, via) => {
                        acknowledgeThrough(newsNumber);
                        track({
                            name: 'release_news_dismissed',
                            newsNumber,
                            via,
                        });
                    }}
                    onNavigate={navigate}
                />
            )}

            <HeaderSlotContext.Provider value={headerSlot}>
                <main>
                    <Suspense fallback={<p>Loading...</p>}>
                        {activeView.view === 'home' && (
                            <Home
                                onOpenGame={(gameName) =>
                                    navigate({ view: 'game', gameName })
                                }
                                onOpenAbout={() => navigate({ view: 'about' })}
                                onOpenLicenses={() =>
                                    navigate({ view: 'licenses' })
                                }
                            />
                        )}
                        {activeView.view === 'game' && (
                            <Game gameName={activeView.gameName} />
                        )}
                        {activeView.view === 'about' && (
                            <About
                                onOpenLicenses={() =>
                                    navigate({ view: 'licenses' })
                                }
                                onOpenFriendship={() =>
                                    navigate({ view: 'friendship' })
                                }
                                onOpenRandomizerModes={() =>
                                    navigate({ view: 'randomizerModes' })
                                }
                            />
                        )}
                        {activeView.view === 'friendship' && <Friendship />}
                        {activeView.view === 'ivCalculator' && (
                            <IvCalculator />
                        )}
                        {activeView.view === 'randomizerModes' && (
                            <RandomizerModes />
                        )}
                        {activeView.view === 'monoPlanner' && <MonoPlanner />}
                        {activeView.view === 'licenses' && <Licenses />}
                    </Suspense>
                </main>
            </HeaderSlotContext.Provider>
        </>
    );
}

interface MenuLinkProps {
    isCurrent: boolean;
    secondary?: boolean;
    onClick: () => void;
    children: ReactNode;
}

function MenuLink({
    isCurrent,
    secondary = false,
    onClick,
    children,
}: MenuLinkProps) {
    return (
        <button
            type="button"
            className={cx(menuLink, secondary && menuLinkSecondary)}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={onClick}
        >
            {children}
        </button>
    );
}

const menuNav = css`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
`;

const menuFooter = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
`;

const menuVersion = css`
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
`;

const menuFooterIcons = css`
  display: flex;
  gap: var(--space-2);
`;

const menuDivider = css`
  width: 100%;
  margin: var(--space-1) 0;
  border: 0;
  border-top: 0.1rem solid var(--color-border);
`;

const menuLink = css`
  padding: var(--space-2) var(--space-3);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text);
  font-size: var(--font-size-base);
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--color-hover-overlay);
  }

  &:focus-visible {
    outline: 0.2rem solid var(--color-accent);
    outline-offset: 0.1rem;
  }

  &[aria-current='page'] {
    background: var(--color-hover-overlay);
    font-weight: var(--font-weight-bold);
  }
`;

const menuLinkSecondary = css`
  && {
    color: var(--color-text-secondary);
    font-size: var(--font-size-sm);
  }
`;
