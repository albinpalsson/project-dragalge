import { expect, type Page, test } from '@playwright/test';

const STORAGE_KEY = 'paldea-nuzlocke-guide:release-news';
const LATEST = 3;

// A browser that has opened the app before, having seen news up to `number`.
// Only seeds a missing checkpoint, so reloads keep what the page stored.
async function returnHaving(page: Page, number: number) {
    await page.addInitScript(
        ({ key, value }) => {
            if (window.localStorage.getItem(key) === null) {
                window.localStorage.setItem(key, value);
            }
        },
        {
            key: STORAGE_KEY,
            value: JSON.stringify({
                schemaVersion: 1,
                acknowledgedThrough: number,
            }),
        },
    );
}

function newsDialog(page: Page) {
    return page.getByRole('dialog', { name: "What's new" });
}

async function storedCheckpoint(page: Page) {
    return page.evaluate(
        (key) => JSON.parse(window.localStorage.getItem(key) ?? 'null'),
        STORAGE_KEY,
    );
}

async function expectNoNewsAfterReload(page: Page) {
    await page.reload();
    await expect(
        page.getByRole('heading', { name: 'Stored games' }),
    ).toBeVisible();
    await expect(newsDialog(page)).toHaveCount(0);
}

test('a first visit shows no news and starts from the latest', async ({
    page,
}) => {
    await page.goto('/');
    await expect(
        page.getByRole('heading', { name: 'Stored games' }),
    ).toBeVisible();
    await expect(newsDialog(page)).toHaveCount(0);
    expect(await storedCheckpoint(page)).toEqual({
        schemaVersion: 1,
        acknowledgedThrough: LATEST,
    });
});

for (const seen of [0, 2]) {
    test(`returning browsers that saw news up to ${seen} see it until they close it`, async ({
        page,
    }) => {
        await returnHaving(page, seen);
        await page.goto('/');

        const dialog = newsDialog(page);
        await expect(
            dialog.getByRole('heading', {
                name: '2026-12-18: Small fixes and tweaks',
            }),
        ).toBeVisible();

        await dialog.getByRole('button', { name: 'Got it' }).click();
        await expect(dialog).toHaveCount(0);
        expect((await storedCheckpoint(page)).acknowledgedThrough).toBe(LATEST);

        await expectNoNewsAfterReload(page);
    });
}

test('the full list of changes starts collapsed and opens', async ({
    page,
}) => {
    await returnHaving(page, 2);
    await page.goto('/');

    const dialog = newsDialog(page);
    const ivCalculatorLink = dialog.getByRole('button', {
        name: 'IV calculator',
    });
    await expect(ivCalculatorLink).toBeHidden();

    await dialog.getByText('Show full list of changes').click();
    await expect(ivCalculatorLink).toBeVisible();
});

test('closing the popup with Escape counts as seen', async ({ page }) => {
    await returnHaving(page, 2);
    await page.goto('/');

    await expect(newsDialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(newsDialog(page)).toHaveCount(0);

    await expectNoNewsAfterReload(page);
});

test('the IV calculator link opens it and counts as seen', async ({ page }) => {
    await returnHaving(page, 2);
    await page.goto('/');

    const dialog = newsDialog(page);
    await dialog.getByText('Show full list of changes').click();
    await dialog.getByRole('button', { name: 'IV calculator' }).click();
    await expect(newsDialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(/#\/iv-calculator$/);
    expect((await storedCheckpoint(page)).acknowledgedThrough).toBe(LATEST);
});

test('closing the popup in one tab closes it in the others', async ({
    context,
}) => {
    const first = await context.newPage();
    await returnHaving(first, 0);
    await first.goto('/');
    const second = await context.newPage();
    await second.goto('/');

    await expect(newsDialog(first)).toBeVisible();
    await expect(newsDialog(second)).toBeVisible();

    await newsDialog(first).getByRole('button', { name: 'Got it' }).click();
    await expect(newsDialog(first)).toHaveCount(0);
    await expect(newsDialog(second)).toHaveCount(0);
});
