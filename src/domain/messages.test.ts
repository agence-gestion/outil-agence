import { describe, expect, it } from 'vitest';
import { de, plural } from './format.ts';
import { phoneLink, whatsappLink } from './messages.ts';

describe('numéros de téléphone', () => {
  it('ajoute l’indicatif du Sénégal seulement quand il manque', () => {
    expect(phoneLink('77 123 45 67')).toBe('tel:+221771234567');
    expect(phoneLink('+221 77 123 45 67')).toBe('tel:+221771234567');
    expect(phoneLink('00 33 6 12 34 56 78')).toBe('tel:+33612345678');
  });

  it('protège le texte placé dans le lien WhatsApp', () => {
    expect(whatsappLink('771234567', 'Loyer & charges ?')).toBe(
      'https://wa.me/221771234567?text=Loyer%20%26%20charges%20%3F',
    );
  });
});

describe('français', () => {
  it('fait l’élision et le pluriel', () => {
    expect([de('Awa'), de('Modou'), de('octobre')]).toEqual(['d’Awa', 'de Modou', 'd’octobre']);
    expect([plural(1, 'loyer reçu'), plural(2, 'loyer reçu')]).toEqual([
      '1 loyer reçu',
      '2 loyers reçus',
    ]);
  });
});
