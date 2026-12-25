import { expect, test } from './fixtures.ts';

test('un loyer reçu change le montant à reverser, même après rechargement', async ({ page }) => {
  await expect(page.getByText('594 800 F')).toBeVisible();

  await page.getByRole('link', { name: 'Ibou est en retard' }).click();
  await page.getByRole('link', { name: 'Loyer reçu' }).click();
  await expect(page.getByText('108 000 F')).toBeVisible();
  await page.getByRole('button', { name: 'Oui, enregistrer' }).click();

  await expect(page.getByText('À garder pour M. Diop : 108 000 F')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Envoyer la quittance' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/221780000000\?text=Bonjour%20Ibou/,
  );

  await page.getByRole('link', { name: 'Retour à l’accueil' }).click();
  await page.reload();
  await expect(page.getByText('702 800 F')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ibou est en retard' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'M. Diop : tout est payé' })).toBeVisible();
});

test('un loyer noté par erreur peut être annulé', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('link', { name: 'Modou Faye' }).click();
  await page.getByRole('button', { name: 'Annuler ce loyer' }).click();
  await expect(page.getByRole('heading', { name: 'Loyers' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'En retard (3)' })).toBeVisible();
});

test('un double appui n’enregistre qu’un seul loyer', async ({ page }) => {
  await page.goto('/loyers/verifier?locataire=locataire-d3&montant=120000');
  await page.getByRole('button', { name: 'Oui, enregistrer' }).dblclick();
  await page.goto('/loyers');
  await expect(page.getByRole('heading', { name: 'Payés (5)' })).toBeVisible();
});

test('la saisie écrite refuse un montant impossible', async ({ page }) => {
  await page.goto('/loyers/nouveau');
  await page.getByLabel('Modou Faye').check();
  const amount = page.getByLabel('Montant reçu');
  await expect(amount).toHaveValue(/150.000/);
  await amount.fill('150000000');
  await expect(page.getByRole('alert')).toContainText('trop grand');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page).toHaveURL(/nouveau/);
});

test('l’argent envoyé quitte le montant à reverser et le loyer n’est plus annulable', async ({
  page,
}) => {
  await page.getByRole('link', { name: 'M. Sarr : tout est payé' }).click();
  await page.getByRole('link', { name: 'J’ai envoyé l’argent' }).click();
  await expect(page.getByText('140 800 F')).toBeVisible();
  await page.getByRole('button', { name: 'Oui, c’est fait' }).click();
  await expect(page.getByRole('heading', { name: 'Envoi enregistré' })).toBeVisible();

  await page.getByRole('link', { name: 'Retour à l’accueil' }).click();
  await expect(page.getByText('454 000 F')).toBeVisible();

  await page.goto('/loyers');
  await page.getByRole('link', { name: 'Astou Ba' }).click();
  await expect(page.getByText('Déjà reversé à M. Sarr')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Annuler ce loyer' })).toBeHidden();
});

test('changer un taux ne modifie pas les commissions déjà gagnées', async ({ page }) => {
  await page.goto('/argent');
  const earned = await page.getByText(/^Commissions/).innerText();

  await page.goto('/proprietaires/diop/modifier');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Ma commission (%)').fill('5');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Commission : 5 %')).toBeVisible();

  await page.goto('/argent');
  await expect(page.getByText(/^Commissions/)).toHaveText(earned.replace(/\n/g, ''));
});
