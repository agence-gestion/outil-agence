import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

/** Remplace le micro : le navigateur « entend » la phrase dès que l'écoute s'arrête. */
const hear = (page: Page, sentence: string) =>
  page.addInitScript((transcript) => {
    class FakeRecognition {
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {}
      abort() {}
      stop() {
        this.onresult?.({ results: [[{ transcript }]] });
        this.onend?.();
      }
    }
    Object.assign(window, {
      SpeechRecognition: FakeRecognition,
      webkitSpeechRecognition: FakeRecognition,
    });
  }, sentence);

test('une phrase complète mène à la vérification', async ({ page }) => {
  await hear(page, 'j’ai reçu 120 000 de Ibou');
  await page.goto('/parler');
  await page.getByRole('button', { name: 'J’ai fini' }).click();
  await expect(page.getByRole('heading', { name: 'Vérifiez' })).toBeVisible();
  await expect(page.getByText('Loyer d’Ibou Seck, décembre 2026')).toBeVisible();
});

test('une phrase incomplète ouvre la saisie, déjà remplie', async ({ page }) => {
  await hear(page, 'Khady a payé');
  await page.goto('/parler');
  await page.getByRole('button', { name: 'J’ai fini' }).click();
  await expect(page.getByText('J’ai entendu « Khady a payé »')).toBeVisible();
  await expect(page.getByLabel('Khady Gueye')).toBeChecked();
});
