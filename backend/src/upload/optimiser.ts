import sharp from 'sharp';

/**
 * Le poids minimal d'une image stockee : le plus grand cote borne selon son
 * usage, jamais agrandi ; WebP ; sans metadonnees (sharp n'en recopie aucune
 * par defaut : ni EXIF, ni position GPS, ni profil). L'orientation EXIF est
 * appliquee avant d'etre perdue.
 */
const TAILLES: Record<string, number> = {
  projects: 1600,
  blog: 1600,
  certifications: 1200,
  site: 1200,
};

/** Logos, avatars : 512 px suffisent largement a leur affichage. */
export function tailleMax(categorie: string): number {
  return TAILLES[categorie] ?? 512;
}

/** Une image ne depasse pas ce nombre de pixels a l'entree : une « bombe »
 *  de decompression est refusee avant d'occuper la memoire. */
const PIXELS_MAX = 50_000_000;

function estSvg(donnees: Buffer): boolean {
  return /<svg[\s>]/i.test(donnees.subarray(0, 4096).toString('utf8'));
}

export async function optimiserImage(
  donnees: Buffer,
  categorie: string,
): Promise<Buffer> {
  const cote = tailleMax(categorie);
  const svg = estSvg(donnees);
  // Un SVG se rasterise a sa taille nominale (72 dpi), souvent minuscule ou
  // immense : la densite est choisie pour que son plus grand cote fasse
  // juste la borne, net sans pixels inutiles.
  let density: number | undefined;
  if (svg) {
    // Lire la taille ne dessine rien : la limite de pixels ne s'applique
    // qu'au rendu, avec la densite ramenee a la borne.
    const meta = await sharp(donnees, {
      failOn: 'error',
      limitInputPixels: false,
    }).metadata();
    const nominal = Math.max(meta.width ?? 0, meta.height ?? 0) || cote;
    density = Math.min(2400, Math.max(1, (72 * cote) / nominal));
  }
  return (
    sharp(donnees, {
      limitInputPixels: PIXELS_MAX,
      ...(density ? { density } : {}),
      failOn: 'error',
    })
      .rotate()
      .resize({
        width: cote,
        height: cote,
        fit: 'inside',
        // Le SVG est vectoriel : l'agrandir ne coute rien en nettete.
        withoutEnlargement: !svg,
      })
      // Effort maximal : un peu plus de calcul une fois, moins d'octets a
      // chaque affichage.
      .webp({ quality: 80, effort: 6 })
      .toBuffer()
  );
}
