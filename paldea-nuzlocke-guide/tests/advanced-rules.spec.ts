import { expect, type Page, test } from '@playwright/test';
import {
    cardFor,
    createGame,
    expandCollapsedSummary,
    selectStarter,
    waitForPersistence,
} from './helpers';

async function addBstRule(
    page: Page,
    kind: 'Stronger than' | 'Weaker than',
    value: string,
) {
    await page.getByRole('button', { name: 'Advanced rules' }).click();
    const dialog = page.getByRole('dialog', { name: 'Advanced rules' });
    await dialog.getByLabel(kind).check();
    await dialog
        .getByRole('spinbutton', { name: 'Base stat total' })
        .fill(value);
    await expect(
        dialog.getByText(/Pokémon stay eligible\.$/).first(),
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'Apply' }).click();
    await expect(dialog).toHaveCount(0);
}

async function pocoPathRow(page: Page, pokemonName: string) {
    const card = cardFor(page, 'Poco Path').first();
    if (
        (await card
            .getByRole('button', { name: 'Show encounters' })
            .count()) === 0
    ) {
        await expandCollapsedSummary(page, 'Poco Path');
    }
    const toggle = card.getByRole('button', { name: 'Show encounters' });
    if ((await toggle.count()) > 0) {
        await toggle.click();
    }
    return card.locator('tr', { hasText: pokemonName }).first();
}

test('a BST cap follows level-up evolutions and turns on Release starter', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'bst-cap-run', {
        preset: 'Fun',
        custom: async (page) => {
            await expect(page.getByLabel('Release starter')).not.toBeChecked();
            await addBstRule(page, 'Stronger than', '450');
            await expect(
                page.getByRole('button', {
                    name: 'Remove BST over 450 from ban list',
                }),
            ).toBeVisible();
            await expect(page.getByLabel('Release starter')).toBeChecked();
        },
    });

    const starterCard = cardFor(page, 'Starter').first();
    await expect(starterCard).not.toContainText('BST over 450');
    await selectStarter(page, 'Fuecoco');
    await expect(cardFor(page, 'Release starter').first()).toBeVisible();

    // Fletchling levels up into Talonflame (499); Pawmi only passes 450 by
    // walking with Let's Go, which the cap does not count.
    const fletchling = await pocoPathRow(page, 'Fletchling');
    await expect(fletchling).toContainText('BST over 450');
    await expect(fletchling.getByRole('button')).toBeDisabled();
    const pawmi = await pocoPathRow(page, 'Pawmi');
    await expect(pawmi.getByRole('button')).toBeEnabled();
    const scatterbug = await pocoPathRow(page, 'Scatterbug');
    await expect(scatterbug.getByRole('button')).toBeEnabled();

    await waitForPersistence(page);
    await page.reload();
    await expect(
        (await pocoPathRow(page, 'Fletchling')).getByRole('button'),
    ).toBeDisabled();

    await page.getByRole('button', { name: 'Game settings' }).click();
    await expect(
        page.getByRole('button', { name: 'Remove BST over 450 from ban list' }),
    ).toBeVisible();
    await expect(page.getByLabel('Release starter')).toBeChecked();
    await page.getByLabel('Apply bans to evolution lines').uncheck();
    await expect(page.getByLabel('Release starter')).not.toBeChecked();
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(
        (await pocoPathRow(page, 'Fletchling')).getByRole('button'),
    ).toBeEnabled();
});

test('a BST floor bans weak Pokémon unless they evolve into strong enough ones', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'bst-floor-run', { preset: 'Clean' });

    await page.getByRole('button', { name: 'Game settings' }).click();
    await page.getByRole('button', { name: 'Advanced rules' }).click();
    const dialog = page.getByRole('dialog', { name: 'Advanced rules' });
    await dialog
        .getByRole('spinbutton', { name: 'Base stat total' })
        .fill('50');
    await expect(dialog.getByRole('button', { name: 'Apply' })).toBeDisabled();
    await dialog
        .getByRole('button', { name: 'How do evolution lines work?' })
        .hover();
    await expect(dialog.getByRole('tooltip')).toContainText(
        "Evolutions by item, stone, trade or friendship don't count",
    );
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await addBstRule(page, 'Weaker than', '250');
    await page.getByRole('button', { name: 'Close dialog' }).click();

    const scatterbug = await pocoPathRow(page, 'Scatterbug');
    await expect(scatterbug).toContainText('BST under 250');
    await expect(scatterbug.getByRole('button')).toBeDisabled();
    await expect(
        (await pocoPathRow(page, 'Hoppip')).getByRole('button'),
    ).toBeEnabled();

    await page.getByRole('button', { name: 'Game settings' }).click();
    // Scatterbug levels up into Vivillon (411).
    await page.getByRole('button', { name: 'Advanced rules' }).click();
    const rulesDialog = page.getByRole('dialog', { name: 'Advanced rules' });
    await rulesDialog.getByLabel('Apply bans to evolution lines').check();
    await rulesDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(
        page
            .getByRole('dialog', { name: 'Game settings' })
            .getByLabel('Apply bans to evolution lines'),
    ).toBeChecked();
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(
        (await pocoPathRow(page, 'Scatterbug')).getByRole('button'),
    ).toBeEnabled();

    await page.getByRole('button', { name: 'Game settings' }).click();
    await page
        .getByRole('button', { name: 'Remove BST under 250 from ban list' })
        .click();
    await expect(
        page.getByRole('button', {
            name: 'Remove BST under 250 from ban list',
        }),
    ).toHaveCount(0);
});
