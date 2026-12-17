import { expect, test } from '@playwright/test';
import {
    cardFor,
    createGame,
    expandCollapsedSummary,
    expectNextStep,
} from './helpers';

test('strong trainer cards de-emphasize collapsed summaries and show rosters', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'strong-trainers-run', {
        preset: 'Clean',
        custom: async (settings) => {
            const showStrongTrainers = settings.getByLabel(
                'Show strong trainers',
            );
            await expect(showStrongTrainers).not.toBeChecked();
            await showStrongTrainers.check();
        },
    });

    await expectNextStep(page, 'Starter');

    const trainers = [
        ['Sofia the Waitress', 'South Province (A5)', 'Indeedee'],
        ['Severino the Office Worker', 'South Province (A3)', 'Jigglypuff'],
        ['Candina the Model', 'West Province (A1)', 'Oinkologne'],
        ['Xavier the Student', 'East Province (A1)', 'Kirlia'],
        ['Angel the Courier', 'South Province (A2)', 'Psyduck'],
    ] as const;

    for (const [name] of trainers) {
        const card = cardFor(page, `Strong trainer - ${name}`).first();
        await expect(card).toBeVisible();
        await expect(card.locator('img')).toHaveCount(0);
        await expect(
            card.getByText('→ Next step', { exact: true }),
        ).toHaveCount(0);
    }

    for (const [name, , firstPokemon] of trainers) {
        await expandCollapsedSummary(page, `Strong trainer - ${name}`);
        await expect(
            cardFor(page, `Strong trainer - ${name}`)
                .first()
                .getByText(firstPokemon),
        ).toBeVisible();
    }

    const angel = cardFor(page, 'Strong trainer - Angel the Courier').first();
    await expect(angel).toContainText(
        'Angel is found at the crossroads just east of Cortondo',
    );
    await expect(
        angel.getByRole('heading', {
            name: 'Strong trainer - Angel the Courier',
            exact: true,
        }),
    ).toBeVisible();
    await expect(angel.locator('header img')).toHaveCount(0);
    await expect(angel).toContainText('South Province (A2)');

    const mudbray = angel
        .locator('article')
        .filter({ hasText: 'Mudbray' })
        .last();
    await expect(mudbray).toContainText('Own Tempo or Stamina');
    await expect(mudbray).toContainText('Oran Berry');
    await mudbray.getByRole('button', { name: 'Stamina', exact: true }).hover();
    await expect(page.getByRole('tooltip')).toBeVisible();
    const item = mudbray.getByRole('button', {
        name: 'Oran Berry',
        exact: true,
    });
    await item.hover();
    await expect(page.getByRole('tooltip')).toContainText('restore 10 HP');

    await expectNextStep(page, 'Starter');

    await page.getByRole('button', { name: 'Game settings' }).click();
    const setting = page.getByLabel('Show strong trainers');
    await expect(setting).toBeChecked();
    await setting.uncheck();
    await expect(
        cardFor(page, 'Strong trainer - Angel the Courier'),
    ).toHaveCount(0);
    await setting.check();
    await expect(
        cardFor(page, 'Strong trainer - Angel the Courier'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).click();
});
