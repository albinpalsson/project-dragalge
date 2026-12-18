import { textLink } from '../../components/text-link';
import type { ReleaseNewsBodyProps } from '../../release-news';

export function SmallChangesNews({ openView }: ReleaseNewsBodyProps) {
    return (
        <>
            <p>
                This latest update contains a batch of small changes, mostly for
                rare cases, special rules and setups, plus some UI polish. If
                you play with default settings, you may not notice much.
            </p>
            <p>The most noticeable changes are:</p>
            <ul>
                <li>
                    Encounter tables can show odds of each encounter being
                    rolled.
                </li>
                <li>
                    Encounter tables allow filtering to show only eligible
                    Pokémon.
                </li>
                <li>
                    The North Province (Area Two) plateau is left out of
                    randomization by default since plateau sub areas are only
                    accessible later on.
                </li>
                <li>
                    It is now possible to switch between Scarlet and Violet in a
                    started run.
                </li>
            </ul>
            <details>
                <summary>Show full list of changes</summary>
                <ul>
                    <li>
                        A new advanced rule bans Pokémon by base stat total
                        (BST).
                    </li>
                    <li>
                        Added a{' '}
                        <button
                            type="button"
                            className={textLink}
                            onClick={() => openView({ view: 'ivCalculator' })}
                        >
                            IV calculator
                        </button>{' '}
                        page.
                    </li>
                    <li>
                        Tera raids accept any Pokémon. (Previously excluded
                        bans)
                    </li>

                    <li>
                        Re-roll only shows when it can give you something
                        different than whats already rolled.
                    </li>
                    <li>Popups now blur the whole page behind them.</li>
                    <li>
                        The Challenging ban preset now bans Salamence, as it was
                        meant to.
                    </li>
                    <li>
                        Version exclusive encounters show in encounter tables.
                    </li>
                    <li>
                        Mono type runs excludes Pokémon that level up out of the
                        type.
                    </li>
                    <li>
                        Charcadet correctly only counts for the mono type its
                        game version evolves it into.
                    </li>
                    <li>
                        Mono type planner ratings are more accurate and explain
                        boss hits in game terms.
                    </li>
                </ul>
            </details>
            <p>Enjoy!</p>
        </>
    );
}
