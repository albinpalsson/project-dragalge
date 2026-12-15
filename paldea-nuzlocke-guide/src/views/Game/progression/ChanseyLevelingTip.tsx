import { ProgressionInfoCard } from '../../../components/ProgressionInfoCard';
import { textLink } from '../../../components/text-link';
import { hashForView } from '../../../view-hash';

export function ChanseyLevelingTip() {
    return (
        <ProgressionInfoCard title="Fast team leveling">
            <p>
                Make a ham sandwich (or any other with Encounter Power: Normal)
                using the picnic function, then visit the area just south of the
                Fairy-type Team Star base. You&apos;ll find lots of Chansey
                there. Battling them provides plenty of XP and helps your team
                level up quickly.
            </p>
            <p>
                Note: every sandwich you make at a picnic also raises your
                Pokémon&apos;s friendship. Be careful if you&apos;d like to
                avoid friendship battle bonuses. See the{' '}
                <a
                    className={textLink}
                    href={hashForView({ view: 'friendship' })}
                >
                    friendship guide
                </a>
                .
            </p>
        </ProgressionInfoCard>
    );
}
