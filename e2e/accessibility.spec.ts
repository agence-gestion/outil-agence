import { expect, expectAccessible, test } from './fixtures.ts';

const PATHS = [
  '/',
  '/loyers',
  '/loyers/nouveau',
  '/loyers/verifier?locataire=locataire-d3&montant=120000',
  '/loyers/recu/locataire-d2-2026-12',
  '/loyers/attendu/locataire-d3/2026-12',
  '/proprietaires',
  '/proprietaires/diop',
  '/proprietaires/diop/envoyer',
  '/proprietaires/nouveau',
  '/envois/envoi-diop',
  '/logements/d1',
  '/logements/s2',
  '/logements/d1/modifier',
  '/locataires/nouveau',
  '/contrats',
  '/contrats/nouveau?locataire=locataire-d1',
  '/argent',
  '/reglages',
];

for (const path of PATHS) {
  test(`${path} est accessible et tient sur un petit écran en très grand`, async ({ page }) => {
    await page.goto('/reglages');
    await page.getByLabel('Très grand').check();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expectAccessible(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test('une adresse inconnue propose de revenir à l’accueil', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL });
  await page.goto('/proprietaires/inconnu');
  await expect(page.getByRole('link', { name: 'Retour à l’accueil' })).toBeVisible();
  await page.close();
});
