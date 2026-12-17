import { MOTIF_CHEMIN_FICHIER } from './chemin-fichier';

describe('le chemin d un fichier stocke', () => {
  it.each([
    'organizations/0bac7b85-1d2e-4f3a-9b8c-7d6e5f4a3b2c.webp',
    'cv/0bac7b85-1d2e-4f3a-9b8c-7d6e5f4a3b2c.pdf',
    '',
  ])('accepte %p', (c) => expect(MOTIF_CHEMIN_FICHIER.test(c)).toBe(true));

  it.each([
    'https://upload.wikimedia.org/logo.png',
    '//traceur.example/p.png',
    '../../etc/passwd',
    'organizations/../../secret.webp',
    'organizations/logo.png',
    'organizations/0bac7b85-1d2e-4f3a-9b8c-7d6e5f4a3b2c.webp?x=1',
    'javascript:alert(1)',
  ])('refuse %p', (c) => expect(MOTIF_CHEMIN_FICHIER.test(c)).toBe(false));
});
