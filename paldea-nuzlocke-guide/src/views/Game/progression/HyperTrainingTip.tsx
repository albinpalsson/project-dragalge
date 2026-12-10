import { ProgressionInfoCard } from '../../../components/ProgressionInfoCard';
import { textLink } from '../../../components/text-link';
import { hashForView } from '../../../view-hash';

export function HyperTrainingTip() {
    return (
        <ProgressionInfoCard title="Hyper Training">
            <p>
                The man next to the Pokémon Center in Montenevera requires
                Bottle Caps for Hyper Training, and only trains Pokémon at level
                50 or higher. Hyper Training gives a Pokémon perfect IV stats: a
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
        </ProgressionInfoCard>
    );
}
