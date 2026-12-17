import { applyDecorators } from '@nestjs/common';
import { IsString, Matches } from 'class-validator';

/**
 * Le chemin d'un fichier stocke par le serveur : `categorie/uuid.webp` (ou
 * `.pdf`), tel que l'upload le rend. Rien d'autre n'entre en base : ni URL
 * externe (que chaque visiteur irait charger chez un tiers), ni chemin qui
 * remonterait les dossiers. La chaine vide reste admise (« pas de fichier »).
 */
export const MOTIF_CHEMIN_FICHIER =
  /^(?:[a-z0-9_-]{1,40}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:webp|pdf))?$/;

export function CheminFichier() {
  return applyDecorators(
    IsString(),
    Matches(MOTIF_CHEMIN_FICHIER, {
      message:
        '$property doit etre un fichier televerse ou importe sur le serveur, pas une URL externe',
    }),
  );
}
