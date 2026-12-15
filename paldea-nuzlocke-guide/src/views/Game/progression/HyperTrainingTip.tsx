import { ProgressionInfoCard } from '../../../components/ProgressionInfoCard';
import { textLink } from '../../../components/text-link';
import {
    formatAdvancedRule,
    splitBanList,
} from '../../../utils/advanced-rules';
import { hashForView } from '../../../view-hash';
import { useGame } from '../GameContext';
import { useBanListEntriesQuery } from '../queries';

export function HyperTrainingTip() {
    const game = useGame();
    const banListEntries = useBanListEntriesQuery(game.name).data ?? [];
    const { rules } = splitBanList(
        banListEntries.map((entry) => entry.pokemon_name),
    );
    const cap = rules
        .filter((rule) => rule.kind === 'cap')
        .sort((a, b) => a.value - b.value)[0];

    if (!cap) {
        return null;
    }

    return (
        <ProgressionInfoCard title="Hyper Training">
            <p>
                The man next to the Pokémon Center in Montenevera asks for
                Bottle Caps for Hyper Training, and trains Pokémon at level 50
                or higher. Hyper Training gives a Pokémon perfect IV stats: a
                Bottle Cap does one stat, and a Gold Bottle Cap does all six.
            </p>
            <p>
                After earning 6 Gym Badges, you can buy Bottle Caps at Delibird
                Presents in Mesagoza, Levincia, and Cascarrafa. You might want
                an{' '}
                <a
                    className={textLink}
                    href={hashForView({ view: 'ivCalculator' })}
                >
                    IV calculator
                </a>{' '}
                to plan for who to train.
            </p>
            <p>
                (You're seeing this because your ban list has '
                {formatAdvancedRule(cap)}' and IVs might matter)
            </p>
        </ProgressionInfoCard>
    );
}
