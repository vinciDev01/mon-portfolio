import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { optimiserImage } from './optimiser';
import {
  ErreurImport,
  preparerUrl,
  svgDangereux,
  telechargerImage,
} from './telechargement';
import { ecrireVariantes, nomVariante, taillesPour } from './variantes';

@Injectable()
export class UploadService {
  private readonly uploadsRoot: string;

  constructor() {
    this.uploadsRoot = path.resolve(process.cwd(), '..', 'uploads');
  }

  async uploadFile(
    file: Express.Multer.File,
    category: string,
  ): Promise<string> {
    const categoryDir = path.join(this.uploadsRoot, category);

    fs.mkdirSync(categoryDir, { recursive: true });

    const uuid = crypto.randomUUID();
    const isPdf = file.mimetype === 'application/pdf';
    const filename = isPdf ? `${uuid}.pdf` : `${uuid}.webp`;
    const outputPath = path.join(categoryDir, filename);

    try {
      if (isPdf) {
        fs.writeFileSync(outputPath, file.buffer);
      } else {
        // Le poids minimal : borne de taille, WebP, sans metadonnees.
        const optimisee = await optimiserImage(file.buffer, category);
        fs.writeFileSync(outputPath, optimisee);

        // Les variantes de densité du médaillon, carrées et jamais agrandies.
        await ecrireVariantes(optimisee, categoryDir, filename, category);
      }
    } catch (err) {
      // Nettoie le principal et toute variante possible ; l'erreur d'origine
      // est celle qui compte, un échec de suppression ne la remplace pas.
      this.supprimerAvecVariantes(path.join(category, filename));
      throw new InternalServerErrorException(
        `Failed to process file: ${(err as Error).message}`,
      );
    }

    return `${category}/${filename}`;
  }

  /**
   * Telecharge une seule fois l'image d'une URL collee et la stocke comme un
   * fichier televerse : seul son chemin local entre en base, l'URL d'origine
   * n'est gardee nulle part. Les visiteurs ne joignent donc jamais le site
   * tiers. Voir `telechargement.ts` pour les protections.
   */
  async importerDepuisUrl(url: string, category: string): Promise<string> {
    let image: { donnees: Buffer; type: string };
    try {
      image = await telechargerImage(preparerUrl(url));
    } catch (err) {
      throw new BadRequestException(
        err instanceof ErreurImport ? err.message : 'Image inaccessible.',
      );
    }
    if (
      image.type === 'image/svg+xml' &&
      svgDangereux(image.donnees.toString('utf8'))
    ) {
      throw new BadRequestException(
        'Ce SVG charge des ressources externes ou contient du code : refuse.',
      );
    }
    let optimisee: Buffer;
    try {
      optimisee = await optimiserImage(image.donnees, category);
    } catch {
      throw new BadRequestException(
        "Le fichier recu n'est pas une image lisible.",
      );
    }
    return this.ecrireImage(optimisee, category);
  }

  /** Ecrit une image deja optimisee et ses variantes ; rend son chemin. */
  private async ecrireImage(webp: Buffer, category: string): Promise<string> {
    const dossier = path.join(this.uploadsRoot, category);
    fs.mkdirSync(dossier, { recursive: true });
    const nom = `${crypto.randomUUID()}.webp`;
    try {
      fs.writeFileSync(path.join(dossier, nom), webp);
      await ecrireVariantes(webp, dossier, nom, category);
    } catch (err) {
      this.supprimerAvecVariantes(path.join(category, nom));
      throw new InternalServerErrorException(
        `Failed to process file: ${(err as Error).message}`,
      );
    }
    return `${category}/${nom}`;
  }

  deleteFile(filePath: string): void {
    this.supprimerAvecVariantes(filePath);
  }

  /** Supprime le fichier et ses variantes ; une absence ou un échec est ignoré. */
  private supprimerAvecVariantes(filePath: string): void {
    const categorie = filePath.split(/[\\/]/)[0];
    const noms = [
      filePath,
      ...taillesPour(categorie).map((t) => nomVariante(filePath, t)),
    ];
    for (const nom of noms) {
      try {
        fs.rmSync(path.join(this.uploadsRoot, nom), { force: true });
      } catch {
        // ignoré volontairement
      }
    }
  }
}
