import { readFile } from 'node:fs/promises';
import { expect, test } from './fixtures.ts';

test('du nouveau propriétaire au contrat en PDF', async ({ page }) => {
  const next = () => page.getByRole('button', { name: 'Continuer' }).click();

  await page.goto('/proprietaires/nouveau');
  await next();
  await expect(page.getByRole('heading', { name: 'Qui est-ce ?' })).toBeVisible();
  await page.getByLabel('Nom et prénom').fill('M. Ibrahima Ndiaye');
  await page.getByLabel('Téléphone').fill('77 000 00 00');
  await page.getByLabel('Numéro de carte').fill('1 000 0000 00000');
  await page.getByLabel('Adresse').fill('Sacré-Cœur 3, Dakar');
  await next();
  await page.getByLabel('Numéro Wave').fill('77 000 00 00');
  await page.getByLabel('Ma commission (%)').fill('8');
  await next();
  await page.getByLabel('Adresse ou quartier').fill('Liberté 6, Dakar');
  await page.getByLabel('Étage et porte').fill('2e, porte B');
  await page.getByLabel('Pièces').fill('3');
  await page.getByLabel('Loyer par mois').fill('150000');
  await page.getByLabel('Charges').fill('5000');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('1 logement libre')).toBeVisible();

  await page.getByRole('link', { name: 'Ajouter un locataire' }).click();
  await page.getByLabel('Nom et prénom').fill('Penda Sow');
  await page.getByLabel('Téléphone').fill('78 000 00 00');
  await page.getByLabel('Numéro de carte').fill('2 000 0000 00000');
  await next();
  await page.getByLabel('Liberté 6, Dakar, 2e, porte B').check();
  await page.getByLabel('Entré le').fill('2027-01-01');
  await expect(page.getByLabel('Premier loyer')).toHaveValue('2027-01');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await page.getByRole('link', { name: 'Faire son contrat' }).click();
  await expect(page.getByLabel('Locataire')).toHaveValue(/.+/);
  await next();
  await expect(page.getByText('31 décembre 2029')).toBeVisible();
  await next();
  await page.getByLabel('Caution').fill('400000');
  await next();
  await expect(page.getByText('300 000 F au plus')).toBeVisible();
  await page.getByLabel('Caution').fill('300000');
  await expect(page.getByText('12 500 F')).toBeVisible();
  await next();
  await page.getByRole('button', { name: 'Relire' }).click();
  await page.getByRole('button', { name: 'Voir le contrat' }).click();
  await expect(page.getByText('M. Ibrahima Ndiaye, bailleur')).toBeVisible();
  await page.getByRole('button', { name: 'Créer le PDF' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger pour imprimer' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Contrat Penda Sow.pdf');
  expect((await readFile(await file.path())).subarray(0, 5).toString()).toBe('%PDF-');
});

test('le logement se libère quand le locataire part', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/logements/d2');
  await page.getByRole('button', { name: 'Le locataire est parti' }).click();
  await expect(page.getByText('Logement libre')).toBeVisible();
});
