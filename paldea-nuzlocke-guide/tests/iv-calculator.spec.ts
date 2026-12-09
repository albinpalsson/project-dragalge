import { expect, test } from '@playwright/test';
import { calculateStat, possibleIvs } from '../src/utils/iv-calculator';

test('the true IV is always within the calculated range', () => {
    const misses: string[] = [];
    for (let base = 1; base <= 255; base += 7) {
        for (let level = 1; level <= 100; level += 3) {
            for (const ev of [0, 4, 100, 252]) {
                for (const nature of ['none', 'plus', 'minus'] as const) {
                    for (const isHp of [true, false]) {
                        const input = { base, level, ev, nature, isHp };
                        for (let iv = 0; iv <= 31; iv++) {
                            const total = calculateStat(input, iv);
                            if (!possibleIvs(input, total).includes(iv)) {
                                misses.push(JSON.stringify({ ...input, iv }));
                            }
                        }
                    }
                }
            }
        }
    }
    expect(misses).toEqual([]);
});

test('IV calculator starts with Skeledirge at level 40', async ({ page }) => {
    await page.goto('/#/iv-calculator');
    await expect(page.getByLabel('Level')).toHaveValue('40');
    await expect(
        page.getByRole('heading', { name: 'Skeledirge' }),
    ).toBeVisible();
    // Skeledirge has 104 base HP: at level 40, 0 IVs give floor(208 * 40 / 100) + 40 + 10 = 133.
    await expect(page.getByLabel('HP total')).toHaveValue('133');
    await expect(page.getByTestId('iv-hp')).toHaveText(/^0–/);
});

test('IV calculator shows ranges and keeps the inputs between pages', async ({
    page,
}) => {
    await page.goto('/#/iv-calculator');
    await page.getByRole('combobox', { name: 'Pokémon' }).fill('Fuecoco');
    await page.getByRole('option', { name: 'Fuecoco' }).click();
    await page.getByLabel('Level').fill('12');

    // Fuecoco has 45 base Attack: at level 12, 0 IVs give 15. The total starts
    // there as an ordinary value that can be edited.
    const total = page.getByLabel('Atk total', { exact: true });
    await expect(total).toHaveValue('15');
    await expect(page.getByTestId('iv-attack')).toHaveText(/^0–/);
    await total.fill('18');
    await expect(page.getByTestId('iv-attack')).toHaveText('19–26');
    await total.fill('99');
    await expect(page.getByTestId('iv-attack')).toHaveText('No match');
    await total.fill('18');

    const attackNature = page.getByLabel('Atk nature', { exact: true });
    const speedNature = page.getByLabel('Speed nature');
    await speedNature.selectOption('plus');
    await attackNature.selectOption('plus');
    await expect(speedNature).toHaveValue('none');
    await attackNature.selectOption('none');
    await expect(page.getByLabel('HP nature')).toHaveCount(0);

    await page.getByLabel('HP EVs').fill('252');
    await page.getByLabel('Def EVs', { exact: true }).fill('252');
    await page.getByLabel('Speed EVs').fill('8');
    await expect(page.getByRole('alert')).toContainText('512');

    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('button', { name: 'Friendship mechanics' }).click();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('button', { name: 'IV calculator' }).click();

    await expect(page.getByRole('heading', { name: 'Fuecoco' })).toBeVisible();
    await expect(page.getByLabel('Level')).toHaveValue('12');
    await expect(total).toHaveValue('18');
    await expect(page.getByLabel('HP EVs')).toHaveValue('252');

    await page.getByRole('combobox', { name: 'Pokémon' }).fill('Crocalor');
    await page.getByRole('option', { name: 'Crocalor' }).click();
    await expect(total).toHaveValue('18');
    await expect(page.getByTestId('iv-attack')).toHaveText(/^0–/);
    await expect(page.getByLabel('HP EVs')).toHaveValue('0');
});
