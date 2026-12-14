import { expect, test } from '@playwright/test';
import {
    boxSection,
    cardFor,
    chooseAnalyticsConsentIfPrompted,
    createGame,
    expandCollapsedSummary,
    openBox,
    resolveEncounter,
    rollEncounter,
    selectBoxPokemon,
    waitForPersistence,
} from './helpers';

test('compact encounter and battle labels fit phone-width viewports', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    await createGame(page, 'compact-header-mobile-run');

    const areaCard = cardFor(page, 'South Province (A1)').first();
    const battleCard = cardFor(page, 'Nemona (2nd rival battle)').first();
    await expect(areaCard).toBeVisible();
    await expect(battleCard).toBeVisible();

    for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        document.documentElement.scrollWidth <=
                        window.innerWidth,
                ),
            )
            .toBe(true);

        for (const card of [areaCard, battleCard]) {
            const bounds = await card.evaluate((element) => {
                const { left, right } = element.getBoundingClientRect();
                return { left, right, viewportWidth: window.innerWidth };
            });
            expect(bounds.left).toBeGreaterThanOrEqual(0);
            expect(bounds.right).toBeLessThanOrEqual(bounds.viewportWidth);
        }
    }
});

test('marking a party member missed removes it from the Box until caught again', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'miss-party-run');

    const pokemon = await rollEncounter(page, 'Poco Path');
    await resolveEncounter(page, 'Poco Path', 'Caught');
    await openBox(page);
    await expect(
        boxSection(page, 'Party').getByRole('img', { name: pokemon }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).click();

    await resolveEncounter(page, 'Poco Path', 'Missed');
    await openBox(page);
    await expect(
        page
            .getByRole('dialog')
            .getByRole('img', { name: pokemon, exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Close dialog' }).click();

    await resolveEncounter(page, 'Poco Path', 'Caught');
    await openBox(page);
    await expect(
        boxSection(page, 'Party').getByRole('img', { name: pokemon }),
    ).toBeVisible();
});

test('missed encounters stay out of Box and can be rerolled after reload', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'reroll-run');

    const card = cardFor(page, 'Poco Path');
    await expect(
        card.first().getByText('South Province', { exact: true }),
    ).toHaveCount(0);
    await expect(card.first().getByText(/^Lv /)).toBeVisible();

    const missed = await rollEncounter(page, 'Poco Path');
    await resolveEncounter(page, 'Poco Path', 'Missed');
    await openBox(page);
    await expect(
        page
            .getByRole('dialog')
            .getByRole('img', { name: missed, exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Close dialog' }).click();

    await waitForPersistence(page);
    await page.reload();

    const reloadedCard = cardFor(page, 'Poco Path');
    await expect(reloadedCard).toContainText('Missed');
    await expect(reloadedCard.getByText(/^Lv /)).toHaveCount(0);
    await expect(
        reloadedCard.getByRole('button', { name: 'Randomize' }),
    ).toBeHidden();
    await expandCollapsedSummary(page, 'Poco Path');
    const expandedCard = cardFor(page, 'Poco Path').first();
    await expect(
        expandedCard.getByText('South Province', { exact: true }),
    ).toBeVisible();
    await expect(
        expandedCard.locator('header').first().getByText(/^Lv /),
    ).toHaveCount(0);
    await expect(
        cardFor(page, 'Poco Path').getByRole('button', { name: 'Re-roll' }),
    ).toBeVisible();
    await rollEncounter(page, 'Poco Path');
    await expect(
        expandedCard.locator('header').first().getByText(/^Lv /),
    ).toBeVisible();
    await expect(
        card.getByRole('button', { name: 'Caught', exact: true }),
    ).toBeEnabled();
});

test('re-roll and manual picks follow the eligible options', async ({
    page,
}) => {
    await page.goto('/');
    // A Grass mono run leaves Hoppip as the only option on Poco Path.
    await createGame(page, 'single-option-run', {
        preset: 'Clean',
        custom: async () => {
            await page.getByRole('checkbox', { name: 'Dupes clause' }).check();
            await page.getByLabel('Mono type run').check();
            await page
                .getByRole('combobox', { name: 'Mono type', exact: true })
                .selectOption('grass');
        },
    });
    await expandCollapsedSummary(page, 'Poco Path');
    const card = cardFor(page, 'Poco Path').first();
    const reroll = card.getByRole('button', { name: 'Re-roll' });

    await card.getByRole('button', { name: 'Encounter', exact: true }).click();
    await expect(
        card.getByRole('button', { name: 'Caught', exact: true }),
    ).toBeVisible();
    await expect(reroll).toHaveCount(0);

    await card.getByRole('button', { name: 'Show encounters' }).click();
    const hoppipRow = card.locator('tr', { hasText: 'Hoppip' }).first();
    const pickHoppip = hoppipRow.getByRole('button', {
        name: 'Pick Hoppip',
        exact: true,
    });
    const lechonkRow = card.locator('tr', { hasText: 'Lechonk' }).first();
    const pickLechonk = lechonkRow.getByRole('button', {
        name: 'Pick Lechonk',
        exact: true,
    });
    const lechonkIcon = card.getByRole('img', { name: 'Lechonk', exact: true });
    await expect(pickHoppip).toBeDisabled();
    await expect(lechonkRow).toContainText('Not allowed in mono run');

    // A banned Pokémon can be picked as an exception. Re-rolling then gives
    // the only eligible one back.
    await pickLechonk.click();
    await expect(lechonkIcon.first()).toBeVisible();
    await expect(pickLechonk).toBeDisabled();
    await expect(pickHoppip).toBeEnabled();
    await reroll.click();
    await expect(lechonkIcon).toHaveCount(0);
    await expect(pickHoppip).toBeDisabled();
    await expect(reroll).toHaveCount(0);

    // The catch makes Hoppip a dupe, leaving nothing to roll.
    await resolveEncounter(page, 'Poco Path', 'Caught');
    await expect(reroll).toHaveCount(0);
    // Picking the caught Hoppip again would reset it, so it stays disabled.
    await expect(hoppipRow).toContainText('Dupes clause');
    await expect(pickHoppip).toBeDisabled();
    await expect(pickLechonk).toBeEnabled();
    await card.getByText('Odds', { exact: true }).click();
    await expect(hoppipRow).toHaveText(/Dupes clause.*—/);
    await expect(pickHoppip).toBeDisabled();

    // Electric has only Pawmi, which differs from the current roll.
    await page.getByRole('button', { name: 'Game settings' }).click();
    await page
        .getByRole('combobox', { name: 'Mono type', exact: true })
        .selectOption('electric');
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await reroll.click();
    await expect(
        card.getByRole('img', { name: 'Pawmi', exact: true }).first(),
    ).toBeVisible();
    await expect(reroll).toHaveCount(0);
});

test('caught encounters update dupes and preserve manual, dupes, and mono reason precedence', async ({
    page,
}) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Start New Game' }).click();
    await page.getByLabel('Name (optional)').fill('dupes-hoppip-run');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Dupes clause' }).check();
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await chooseAnalyticsConsentIfPrompted(page);

    const pocoPathCard = cardFor(page, 'Poco Path').first();
    await pocoPathCard.click();
    await pocoPathCard.getByRole('button', { name: 'Show encounters' }).click();
    const pocoHoppipRow = pocoPathCard
        .locator('tr', { hasText: 'Hoppip' })
        .first();
    const pocoHoppip = pocoHoppipRow.getByRole('button', {
        name: 'Pick Hoppip',
        exact: true,
    });
    await expect(pocoHoppipRow).not.toContainText('Banned by game settings');
    await page.getByRole('button', { name: 'Game settings' }).click();
    const addBan = page.getByRole('combobox', {
        name: 'Add a Pok\u00e9mon ban',
    });
    await addBan.fill('Skiploom');
    await addBan.press('Enter');
    await expect(pocoHoppipRow).toContainText('Banned by game settings');
    // A banned Pok\u00e9mon can still be picked as an exception.
    await expect(pocoHoppip).toBeEnabled();
    await page
        .getByRole('button', { name: 'Remove Skiploom from ban list' })
        .click();
    await expect(pocoHoppipRow).not.toContainText('Banned by game settings');
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await pocoHoppip.click();
    await resolveEncounter(page, 'Poco Path', 'Caught');

    const southProvinceCard = cardFor(page, 'South Province (A1)').first();
    await southProvinceCard.click();
    await southProvinceCard
        .getByRole('button', { name: 'Show encounters' })
        .click();

    const hoppipRow = southProvinceCard
        .locator('tr', { hasText: 'Hoppip' })
        .first();
    await expect(hoppipRow).toContainText('Dupes clause');
    await expect(
        hoppipRow.getByRole('button', { name: 'Pick Hoppip' }),
    ).toBeEnabled();

    await page.getByRole('button', { name: 'Game settings' }).click();
    await page.getByLabel('Mono type run').check();
    await page
        .getByRole('combobox', { name: 'Mono type', exact: true })
        .selectOption('normal');
    await expect(
        page.getByRole('combobox', { name: 'Mono type', exact: true }),
    ).toHaveValue('normal');
    await expect(hoppipRow).toContainText('Dupes clause');
    const banInput = page.getByRole('combobox', {
        name: 'Add a Pok\u00e9mon ban',
    });
    await banInput.fill('Hoppip');
    await banInput.press('Enter');
    await expect(hoppipRow).toContainText('Banned by game settings');
    await expect(hoppipRow).not.toContainText('Dupes clause');
    await page
        .getByRole('button', { name: 'Remove Hoppip from ban list' })
        .click();
    await expect(hoppipRow).toContainText('Dupes clause');
    await expect(hoppipRow).not.toContainText('Not allowed in mono run');
    await page.getByRole('button', { name: 'Close dialog' }).click();

    await resolveEncounter(page, 'Poco Path', 'Missed');
    await expect(hoppipRow).toContainText('Not allowed in mono run');
    await expect(hoppipRow).not.toContainText('Dupes clause');
    await resolveEncounter(page, 'Poco Path', 'Caught');
    await expect(hoppipRow).toContainText('Dupes clause');

    await page.getByRole('button', { name: 'Game settings' }).click();
    await page.getByLabel('Dupes clause').uncheck();
    await expect(hoppipRow).toContainText('Not allowed in mono run');
    await page.getByRole('button', { name: 'Close dialog' }).click();
});

test('the Eligible switch hides banned rows on every card and is remembered', async ({
    page,
}) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Start New Game' }).click();
    await page.getByLabel('Name (optional)').fill('eligible-switch-run');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Dupes clause' }).check();
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await chooseAnalyticsConsentIfPrompted(page);

    const pocoPathCard = cardFor(page, 'Poco Path').first();
    await pocoPathCard.click();
    await pocoPathCard.getByRole('button', { name: 'Show encounters' }).click();
    await pocoPathCard
        .getByRole('button', { name: 'Pick Hoppip', exact: true })
        .first()
        .click();
    await resolveEncounter(page, 'Poco Path', 'Caught');

    const areaCard = cardFor(page, 'South Province (A1)').first();
    await areaCard.click();
    const showButton = areaCard.getByRole('button', {
        name: 'Show encounters',
    });
    const count = (await showButton.innerText()).match(/\d+/)?.[0];
    await showButton.click();

    const hoppipRows = areaCard.locator('tbody tr', { hasText: 'Hoppip' });
    await expect(hoppipRows.first()).toContainText('Dupes clause');
    await areaCard.getByText('Eligible', { exact: true }).click();
    await expect(hoppipRows).toHaveCount(0);
    await expect(
        areaCard.getByRole('button', { name: 'Hide encounters' }),
    ).toContainText(`Hide ${count} encounters`);

    // Another table follows once reopened, and keeps its caught Pokemon listed.
    await pocoPathCard.getByRole('button', { name: 'Hide encounters' }).click();
    await pocoPathCard.getByRole('button', { name: 'Show encounters' }).click();
    await expect(
        pocoPathCard.getByRole('switch', { name: 'Eligible only' }),
    ).toBeChecked();
    await expect(
        pocoPathCard.locator('tr[data-picked="true"]').first(),
    ).toContainText('Hoppip');

    await waitForPersistence(page);
    await page.reload();
    await areaCard.click();
    await areaCard.getByRole('button', { name: 'Show encounters' }).click();
    await expect(
        areaCard.getByRole('switch', { name: 'Eligible only' }),
    ).toBeChecked();
    await expect(hoppipRows).toHaveCount(0);

    await areaCard.getByText('All', { exact: true }).first().click();
    await expect(hoppipRows.first()).toContainText('Dupes clause');

    // No Dragon types live here, so a Dragon mono run leaves nothing to list.
    await areaCard.getByText('Eligible', { exact: true }).click();
    await page.getByRole('button', { name: 'Game settings' }).click();
    await page.getByLabel('Mono type run').check();
    await page
        .getByRole('combobox', { name: 'Mono type', exact: true })
        .selectOption('dragon');
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(areaCard.locator('tbody tr')).toHaveText([
        'No eligible encounters here.',
    ]);
});

test('the Odds view lists roll chances and is remembered across cards', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'roll-odds-run', {
        preset: 'Clean',
        custom: async () => {
            await page
                .getByRole('combobox', { name: 'Randomizer', exact: true })
                .selectOption('equal');
            await page.getByRole('checkbox', { name: 'Dupes clause' }).check();
        },
    });

    const pocoPathCard = cardFor(page, 'Poco Path').first();
    await pocoPathCard.click();
    await pocoPathCard.getByRole('button', { name: 'Show encounters' }).click();
    await pocoPathCard.getByText('Odds', { exact: true }).click();
    await expect(pocoPathCard.locator('thead th')).toHaveText([
        'Pokemon',
        'Roll chance',
        'Pick',
    ]);

    await pocoPathCard
        .getByRole('button', { name: 'Pick Hoppip', exact: true })
        .click();
    await resolveEncounter(page, 'Poco Path', 'Caught');
    const picked = pocoPathCard.locator('tr[data-picked="true"]');
    await expect(picked).toHaveText(/Hoppip.*Dupes clause.*—/);

    const areaCard = cardFor(page, 'South Province (A1)').first();
    await areaCard.click();
    await areaCard.getByRole('button', { name: 'Show encounters' }).click();
    const rows = areaCard.locator('tbody tr');
    const hoppipRow = rows.filter({ hasText: 'Hoppip' });
    await expect(hoppipRow).toHaveCount(1);
    await expect(hoppipRow).toHaveText(/Dupes clause.*—/);

    const names = await rows.locator('td:first-child').allTextContents();
    expect(new Set(names).size).toBe(names.length);
    const eligibleCount = names.length - 1;
    const share = `${(100 / eligibleCount).toFixed(1)}%`;
    await expect(
        rows.locator('td:nth-child(2)').filter({ hasText: share }),
    ).toHaveCount(eligibleCount);

    await areaCard.getByText('Eligible', { exact: true }).click();
    await expect(rows).toHaveCount(eligibleCount);
    await expect(hoppipRow).toHaveCount(0);

    await waitForPersistence(page);
    await page.reload();
    await areaCard.click();
    await areaCard.getByRole('button', { name: 'Show encounters' }).click();
    await expect(
        areaCard.getByRole('switch', { name: 'Show roll odds' }),
    ).toBeChecked();
    await expect(rows).toHaveCount(eligibleCount);

    await areaCard.getByText('Spawns', { exact: true }).click();
    await expect(
        areaCard.getByRole('columnheader', { name: 'Spawn rate' }),
    ).toBeVisible();
});

test('evolution preserves the original grouped encounter name and icon', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'original-form-run', { preset: 'Clean' });
    const location = 'South Province (A2)';
    const original = 'Flab\u00e9b\u00e9 (Red Flower)';
    const group = 'Flab\u00e9b\u00e9';
    await expandCollapsedSummary(page, location);

    const card = cardFor(page, location).first();
    await card.getByRole('button', { name: 'Show encounters' }).click();
    await card
        .getByRole('button', { name: `Pick ${original}`, exact: true })
        .first()
        .click();
    await card.getByRole('button', { name: 'Hide encounters' }).click();
    const icon = card.getByRole('img', { name: group, exact: true });
    await expect(icon).toBeVisible();
    const originalSource = await icon.getAttribute('src');
    if (!originalSource) {
        throw new Error('Original encounter icon is missing');
    }
    await resolveEncounter(page, location, 'Caught');
    await openBox(page);
    await selectBoxPokemon(page, 'Party', original);
    const evolution = page.getByRole('region', {
        name: 'Evolution',
        exact: true,
    });
    const evolved = await evolution.locator('strong').first().innerText();
    expect(evolved).toMatch(/^Floette/);
    await evolution
        .getByRole('button', { name: 'Evolve', exact: true })
        .click();
    await expect(
        boxSection(page, 'Party').getByRole('img', {
            name: evolved,
            exact: true,
        }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(card.getByText(`${group} Caught`, { exact: true })).toHaveText(
        `${group} Caught`,
    );
    await expect(icon).toHaveAttribute('src', originalSource);

    await waitForPersistence(page);
    await page.reload();
    await expect(card.getByText(group, { exact: true })).toBeVisible();
    await expect(icon).toHaveAttribute('src', originalSource);
    await expandCollapsedSummary(page, location);
    await expect(card.getByText(`${group} Caught`, { exact: true })).toHaveText(
        `${group} Caught`,
    );
    await expect(icon).toHaveAttribute('src', originalSource);
    await openBox(page);
    await expect(
        boxSection(page, 'Party').getByRole('img', {
            name: evolved,
            exact: true,
        }),
    ).toBeVisible();
});

test('Oricorio can change style with a nectar and keeps its encounter', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'nectar-run', { preset: 'Clean' });
    const location = 'South Province (A1)';
    const original = 'Oricorio (PomPom Style)';
    await expandCollapsedSummary(page, location);

    const card = cardFor(page, location).first();
    await card.getByRole('button', { name: 'Show encounters' }).click();
    await card
        .getByRole('button', { name: `Pick ${original}`, exact: true })
        .first()
        .click();
    await card.getByRole('button', { name: 'Hide encounters' }).click();
    await resolveEncounter(page, location, 'Caught');

    await openBox(page);
    await selectBoxPokemon(page, 'Party', original);
    const evolution = page.getByRole('region', {
        name: 'Evolution',
        exact: true,
    });
    await expect(evolution).toContainText(
        '3 evolution paths available - Nectar is available at the Delibird Presents store after defeating Iono.',
    );
    await evolution.getByRole('button', { name: 'View paths' }).click();
    const paths = page.getByRole('dialog', { name: 'Evolution paths' });
    await paths
        .getByRole('button', { name: 'Evolve', exact: true })
        .first()
        .click();

    await expect(
        boxSection(page, 'Party').getByRole('img', {
            name: /^Oricorio \((?!PomPom)/,
        }),
    ).toBeVisible();
});

test('Rotom can change form with the Rotom Catalog and keeps its encounter', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'catalog-run', { preset: 'Clean' });
    const location = 'East Province (A2)';
    await expandCollapsedSummary(page, location);

    const card = cardFor(page, location).first();
    await card.getByRole('button', { name: 'Show encounters' }).click();
    await card
        .getByRole('button', { name: 'Pick Rotom', exact: true })
        .first()
        .click();
    await card.getByRole('button', { name: 'Hide encounters' }).click();
    await resolveEncounter(page, location, 'Caught');

    await openBox(page);
    await selectBoxPokemon(page, 'Party', 'Rotom');
    const evolution = page.getByRole('region', {
        name: 'Evolution',
        exact: true,
    });
    await expect(evolution).toContainText(
        "5 evolution paths available - The Rotom Catalog can be bought at the Porto Marinada Market once you finish the Cascarrafa Gym's test.",
    );
    await evolution.getByRole('button', { name: 'View paths' }).click();
    const paths = page.getByRole('dialog', { name: 'Evolution paths' });
    await paths
        .getByRole('button', { name: 'Evolve', exact: true })
        .first()
        .click();

    await expect(
        boxSection(page, 'Party').getByRole('img', {
            name: /^Rotom \(\w+ Form\)/,
        }),
    ).toBeVisible();
});

test('available Paldea trade offers replace and restore the current encounter Pokemon', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'trade-run', { preset: 'Clean' });

    const openEncounter = async (locationName: string) => {
        let card = cardFor(page, locationName).first();
        await expect(card).toBeVisible();
        if (
            (await card
                .getByRole('button', { name: 'Show encounters' })
                .count()) === 0 &&
            (await card
                .getByRole('button', { name: 'Hide encounters' })
                .count()) === 0
        ) {
            await card.click();
            card = cardFor(page, locationName).first();
        }
        const showEncounters = card.getByRole('button', {
            name: 'Show encounters',
        });
        if ((await showEncounters.count()) > 0) {
            await showEncounters.click();
        }
        return cardFor(page, locationName).first();
    };

    const pickEncounter = async (locationName: string, pokemonName: string) => {
        const card = await openEncounter(locationName);
        await card
            .getByRole('button', { name: `Pick ${pokemonName}`, exact: true })
            .first()
            .click();
        return cardFor(page, locationName).first();
    };

    const flabebeLocation = 'South Province (A2)';
    const flabebe = 'Flab\u00e9b\u00e9 (Blue Flower)';
    let card = await pickEncounter(flabebeLocation, flabebe);
    await expect(card).toContainText(
        'Flab\u00e9b\u00e9 can be traded for a Snom (Lv. 10) in Cortondo from a girl on the main path of the city. Mark trade here to change the species in your box.',
    );
    await resolveEncounter(page, flabebeLocation, 'Caught');
    await card.getByRole('button', { name: 'Trade', exact: true }).click();
    await expect(
        card.getByRole('img', { name: 'Flab\u00e9b\u00e9', exact: true }),
    ).toBeVisible();
    await expect(card).toContainText('Caught');
    await expect(card).toContainText('Found in');

    await openBox(page);
    await expect(
        boxSection(page, 'Party').getByRole('img', {
            name: 'Snom',
            exact: true,
        }),
    ).toBeVisible();

    await selectBoxPokemon(page, 'Party', 'Snom');
    const evolution = page.getByRole('region', {
        name: 'Evolution',
        exact: true,
    });
    const evolvedPokemon = await evolution
        .locator('strong')
        .first()
        .innerText();
    await evolution
        .getByRole('button', { name: 'Evolve', exact: true })
        .click();
    await expect(
        boxSection(page, 'Party').getByRole('img', {
            name: evolvedPokemon,
            exact: true,
        }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog' }).click();
    await expect(
        card.getByRole('button', { name: 'Undo trade', exact: true }),
    ).toBeVisible();

    await waitForPersistence(page);
    await page.reload();
    card = await openEncounter(flabebeLocation);
    await expect(
        card.getByRole('img', { name: 'Flab\u00e9b\u00e9', exact: true }),
    ).toBeVisible();
    await expect(
        card.getByRole('button', { name: 'Undo trade', exact: true }),
    ).toBeVisible();
    await card.getByRole('button', { name: 'Undo trade', exact: true }).click();
    await expect(
        card.getByRole('img', { name: 'Flab\u00e9b\u00e9', exact: true }),
    ).toBeVisible();
    await expect(card).toContainText('Caught');

    card = await pickEncounter('South Province (A1)', 'Wooper (Paldean Form)');
    await expect(card).toContainText(
        'Paldean Wooper can be traded for a Johtonian Wooper (Lv. 18) in Cascarrafa from a trainer next to the center fountain. Mark trade here to change the species in your box.',
    );
    await card.getByRole('button', { name: 'Trade', exact: true }).click();
    await expect(
        card.getByRole('img', {
            name: 'Wooper (Paldean Form)',
            exact: true,
        }),
    ).toBeVisible();
    await card.getByRole('button', { name: 'Undo trade', exact: true }).click();
    await expect(
        card.getByRole('img', {
            name: 'Wooper (Paldean Form)',
            exact: true,
        }),
    ).toBeVisible();
});

test('other-version Pokemon are listed and pickable but never rolled', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'other-version-run', {
        preset: 'Clean',
        variant: 's',
    });
    await expandCollapsedSummary(page, 'South Province (A2)');

    const card = cardFor(page, 'South Province (A2)').first();
    await card.getByRole('button', { name: 'Show encounters' }).click();
    // Misdreavus is only found here in Violet.
    const row = card.locator('tbody tr', { hasText: 'Misdreavus' }).first();
    await expect(row).toContainText('Violet only');
    await expect(
        row.getByRole('button', { name: 'Pick Misdreavus' }),
    ).toBeEnabled();

    await card.getByText('Odds', { exact: true }).click();
    await expect(row).toHaveText(/Violet only.*—/);
});

test('the game version can be switched after the game is created', async ({
    page,
}) => {
    await page.goto('/');
    await createGame(page, 'switch-version-run', {
        preset: 'Clean',
        variant: 's',
    });
    await expandCollapsedSummary(page, 'South Province (A2)');

    const card = cardFor(page, 'South Province (A2)').first();
    await card.getByRole('button', { name: 'Show encounters' }).click();
    // Misdreavus is only found here in Violet.
    const row = card.locator('tbody tr', { hasText: 'Misdreavus' }).first();
    await expect(row).toContainText('Violet only');

    await page.getByRole('button', { name: 'Game settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Game settings' });
    await dialog
        .getByRole('button', { name: 'Scarlet. Click to switch to Violet' })
        .click();
    const toggle = dialog.getByRole('button', {
        name: 'Violet. Click to switch to Scarlet',
    });
    // The full name stays up for a while after the pointer has left.
    await page.mouse.move(0, 0);
    await expect(toggle).toHaveText('Violet', { useInnerText: true });
    await expect(toggle).toHaveText('V', { useInnerText: true });
    await toggle.hover();
    await expect(toggle).toHaveText('Violet', { useInnerText: true });
    await dialog.getByRole('button', { name: 'Close dialog' }).click();
    await expect(row).not.toContainText('Violet only');

    await waitForPersistence(page);
    await page.reload();
    await page.getByRole('button', { name: 'Game settings' }).click();
    await expect(
        page.getByRole('button', {
            name: 'Violet. Click to switch to Scarlet',
        }),
    ).toBeVisible();
});
