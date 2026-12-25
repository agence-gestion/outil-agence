import { readFile } from 'node:fs/promises';
import { expect, expectAccessible, test } from './fixtures.ts';

test('la copie contient toutes les données, au jour où elle est faite', async ({ page }) => {
  await page.goto('/reglages');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger une copie' }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('Copie agence 2026-12-25.json');

  const copy = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(Object.keys(copy)).toEqual([
    'owners',
    'homes',
    'tenants',
    'payments',
    'payouts',
    'leases',
  ]);
  expect(copy.tenants).toContainEqual(expect.objectContaining({ name: 'Awa Ndour' }));
  expect(copy.payments.length).toBeGreaterThan(0);

  await expect(page.getByRole('status')).toContainText('Copie prête');
  await expectAccessible(page);
});
