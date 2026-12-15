import { expect, type Locator, type Page, test } from '@playwright/test';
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
    const pawmi = await pocoPathRow(page, 'Pawmi');
    await expect(pawmi).not.toContainText('BST over 450');
    const scatterbug = await pocoPathRow(page, 'Scatterbug');
    await expect(scatterbug).not.toContainText('BST over 450');

    await waitForPersistence(page);
    await page.reload();
    await expect(await pocoPathRow(page, 'Fletchling')).toContainText(
        'BST over 450',
    );

    await page.getByRole('button', { name: 'Game settings' }).click();
    await expect(
        page.getByRole('button', { name: 'Remove BST over 450 from ban list' }),
    ).toBeVisible();
    await expect(page.getByLabel('Release starter')).toBeChecked();
    await page.getByLabel('Apply bans to evolution lines').uncheck();
    await expect(page.getByLabel('Release starter')).not.toBeChecked();
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(await pocoPathRow(page, 'Fletchling')).not.toContainText(
        'BST over 450',
    );
});

async function boxOf(locator: Locator) {
    const box = await locator.boundingBox();
    if (!box) {
        throw new Error('Element is not visible');
    }
    return box;
}

test('clicking a BST chart bar sets the round limit that keeps that bar', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'bst-chart-run', { preset: 'Clean' });

    await page.getByRole('button', { name: 'Game settings' }).click();
    await page.getByRole('button', { name: 'Advanced rules' }).click();
    const dialog = page.getByRole('dialog', { name: 'Advanced rules' });
    const field = dialog.getByRole('spinbutton', { name: 'Base stat total' });
    const apply = dialog.getByRole('button', { name: 'Apply' });

    // Only the visible bar reacts to the pointer, so the mouse aims near the
    // bottom of each full-height column button.
    const barBottom = async (name: string) => {
        const box = await boxOf(dialog.getByRole('button', { name }));
        return { x: box.x + box.width / 2, y: box.y + box.height - 4, box };
    };

    const keep480 = await barBottom('Keep BST 451–480 and lower');
    await page.mouse.click(keep480.x, keep480.y);
    await expect(field).toHaveValue('480');
    await expect(
        dialog.getByText(/Pokémon stay eligible\.$/).first(),
    ).toBeVisible();

    // A number kept across kinds would ban the opposite set.
    await dialog.getByLabel('Weaker than').check();
    await expect(field).toHaveValue('');
    await expect(apply).toBeDisabled();

    const preview = dialog.getByText(/^Ban BST under 390\. /);
    const left = await barBottom('Keep BST 391–420 and higher');
    await page.mouse.move(left.x, left.y);
    await expect(preview).toBeVisible();
    // The gap before the next bar keeps the preview, so it doesn't flicker.
    const right = await barBottom('Keep BST 421–450 and higher');
    const gapX = (left.box.x + left.box.width + right.box.x) / 2;
    await page.mouse.move(gapX, left.y);
    await expect(preview).toBeVisible();
    await dialog.getByRole('heading', { name: 'Advanced rules' }).hover();
    await expect(preview).toHaveCount(0);

    // The empty space above a short bar does nothing.
    const short = await barBottom('Keep BST 541+ and higher');
    await page.mouse.move(short.x, short.box.y + 4);
    await expect(dialog.getByText(/^Ban BST /)).toHaveCount(0);
    await expect(field).toHaveValue('');

    await page.mouse.click(left.x, left.y);
    await expect(field).toHaveValue('390');
    await apply.click();
    await expect(
        page.getByRole('button', {
            name: 'Remove BST under 390 from ban list',
        }),
    ).toBeVisible();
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
    await expect(await pocoPathRow(page, 'Hoppip')).not.toContainText(
        'BST under 250',
    );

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
    await expect(await pocoPathRow(page, 'Scatterbug')).not.toContainText(
        'BST under 250',
    );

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
