import { expect, type Page, test } from '@playwright/test';
import {
    cardFor,
    chooseAnalyticsConsentIfPrompted,
    expandCollapsedSummary,
    waitForPersistence,
} from './helpers';

async function createMonoGame(
    page: Page,
    name: string,
    type: string,
    futureEvolutions = false,
) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Start New Game' }).click();
    await page.getByLabel('Name (optional)').fill(name);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByLabel('Mono type run').check();
    await page
        .getByRole('combobox', { name: 'Mono type', exact: true })
        .selectOption(type);
    await page
        .getByLabel('Allow Pokémon evolving into the mono type')
        .setChecked(futureEvolutions);
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await chooseAnalyticsConsentIfPrompted(page);
    await expect(cardFor(page, 'Starter').first()).toBeVisible();
}

function starterOptions(page: Page) {
    return cardFor(page, 'Starter').first().getByRole('listitem');
}

test('empty encounter pool can be confirmed or picked from anyway', async ({
    page,
}) => {
    await createMonoGame(page, 'mono-dragon-run', 'dragon');

    await expandCollapsedSummary(page, 'Poco Path');
    const card = cardFor(page, 'Poco Path').first();
    await card.getByRole('button', { name: 'Confirm' }).click();

    await expect(card).toContainText('Skipped');
    await expect(card.getByRole('button', { name: 'Undo skip' })).toBeVisible();

    await card.getByRole('button', { name: 'Collapse encounter' }).click();
    await expect(card).toContainText('No encounter available');
    await expect(card).toContainText('Skipped');
    await expect(card).not.toContainText('?');
    await waitForPersistence(page);
    await page.reload();
    await expect(card).toContainText('No encounter available');
    await expect(card).toContainText('Skipped');
    await expect(card).not.toContainText('?');

    await expandCollapsedSummary(page, 'Poco Path');
    await card.getByRole('button', { name: 'Undo skip' }).click();
    await expect(card.getByRole('button', { name: 'Confirm' })).toBeVisible();
    await card.getByRole('button', { name: 'Collapse encounter' }).click();
    await expect(card).toContainText('?');
    await expect(card).not.toContainText('Skipped');
    await expect(card).not.toContainText('No encounter available');

    // Nothing is eligible, but a banned Pokémon can still be picked.
    await expandCollapsedSummary(page, 'Poco Path');
    await card.getByRole('button', { name: 'Show encounters' }).click();
    const hoppipRow = card.locator('tr', { hasText: 'Hoppip' }).first();
    const pickHoppip = hoppipRow.getByRole('button', {
        name: 'Pick Hoppip',
        exact: true,
    });
    await expect(hoppipRow).toContainText('Not allowed in mono run');
    await pickHoppip.click();
    await expect(pickHoppip).toBeDisabled();
    await expect(card.getByRole('button', { name: 'Confirm' })).toHaveCount(0);
    await expect(
        card.getByRole('button', { name: 'Caught', exact: true }),
    ).toBeVisible();
    await expect(
        card.getByRole('button', { name: 'Missed', exact: true }),
    ).toBeVisible();
    await expect(
        card.getByRole('button', { name: /^(Randomize|Encounter|Re-roll)$/ }),
    ).toHaveCount(0);
});

test('Mono settings update encounter pools while starters honor manual bans', async ({
    page,
}) => {
    await createMonoGame(page, 'mono-live-lookup-run', 'fire');
    await expect(starterOptions(page)).toHaveCount(3);
    for (const starter of await starterOptions(page).all()) {
        await expect(starter.getByRole('button')).toBeEnabled();
    }
    await expandCollapsedSummary(page, 'Poco Path');
    const card = cardFor(page, 'Poco Path').first();
    await card.getByRole('button', { name: 'Show encounters' }).click();
    const hoppipRow = card.locator('tr', { hasText: 'Hoppip' }).first();
    const lechonkRow = card.locator('tr', { hasText: 'Lechonk' }).first();

    await expect(hoppipRow).toContainText('Not allowed in mono run');
    await expect(card.getByRole('button', { name: 'Confirm' })).toBeVisible();

    await page.getByRole('button', { name: 'Game settings' }).click();
    await page
        .getByRole('combobox', { name: 'Mono type', exact: true })
        .selectOption('grass');
    await expect(hoppipRow).not.toContainText('Not allowed in mono run');
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(lechonkRow).toContainText('Not allowed in mono run');
    await expect(
        card.getByRole('button', { name: /^(Randomize|Encounter)$/ }),
    ).toBeEnabled();
    await expect(card.getByRole('button', { name: 'Confirm' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Game settings' }).click();
    await page.getByLabel('Mono type run').uncheck();
    await expect(lechonkRow).not.toContainText('Not allowed in mono run');
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await page.getByRole('button', { name: 'Game settings' }).click();
    await page.getByLabel('Mono type run', { exact: true }).check();
    await page
        .getByRole('combobox', { name: 'Mono type', exact: true })
        .selectOption('fire');
    const banInput = page.getByRole('combobox', {
        name: 'Add a Pok\u00e9mon ban',
    });
    for (const name of ['Fuecoco', 'Quaxly']) {
        await banInput.fill(name);
        await banInput.press('Enter');
        await expect(
            starterOptions(page).filter({ hasText: name }).getByRole('button'),
        ).toBeDisabled();
    }
    await page.getByRole('button', { name: 'Close dialog' }).click();

    const options = starterOptions(page);
    await expect(options.filter({ hasText: 'Fuecoco' })).toContainText(
        'Banned by game settings',
    );
    await expect(options.filter({ hasText: 'Quaxly' })).toContainText(
        'Banned by game settings',
    );
    await expect(
        options.filter({ hasText: 'Sprigatito' }).getByRole('button'),
    ).toBeEnabled();
    const starterCard = cardFor(page, 'Starter').first();
    await starterCard
        .getByRole('button', { name: /^(Randomize|Encounter)$/ })
        .click();
    await expect(
        starterCard.getByRole('img', { name: 'Sprigatito', exact: true }),
    ).toBeVisible();
    await page
        .getByRole('button', { name: 'Game settings', exact: true })
        .click();
    await page
        .getByRole('combobox', { name: 'Mono type', exact: true })
        .selectOption('ghost');
    await expect(cardFor(page, 'Release starter').first()).toBeVisible();
    await page.getByLabel('Allow Pokémon evolving into the mono type').check();
    await expect(cardFor(page, 'Release starter')).toHaveCount(0);
    await page.getByRole('button', { name: 'Close dialog' }).click();
});

test('Pokémon that level up out of the mono type are excluded', async ({
    page,
}) => {
    await createMonoGame(page, 'mono-normal-run', 'normal');
    await expandCollapsedSummary(page, 'Poco Path');
    const card = cardFor(page, 'Poco Path').first();
    await card.getByRole('button', { name: 'Show encounters' }).click();

    // Fletchling becomes Fire/Flying Fletchinder at level 17.
    const fletchlingRow = card.locator('tr', { hasText: 'Fletchling' }).first();
    await expect(fletchlingRow).toContainText('Evolves out of mono type');
    const lechonkRow = card.locator('tr', { hasText: 'Lechonk' }).first();
    await expect(lechonkRow).not.toContainText('mono');
});
