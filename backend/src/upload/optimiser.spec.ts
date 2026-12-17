import sharp from 'sharp';
import { optimiserImage, tailleMax } from './optimiser';

const image = (l: number, h: number) =>
  sharp({
    create: { width: l, height: h, channels: 3, background: '#c33' },
  })
    .png()
    .toBuffer();

describe("l'optimisation des images", () => {
  it('borne le plus grand cote selon la categorie', () => {
    expect(tailleMax('organizations')).toBe(512);
    expect(tailleMax('technologies')).toBe(512);
    expect(tailleMax('projects')).toBe(1600);
  });

  it('reduit sans deformer, en WebP, sans metadonnees', async () => {
    const source = await sharp(await image(3840, 1920))
      .withMetadata({ exif: { IFD0: { Artist: 'quelqu un' } } })
      .jpeg()
      .toBuffer();
    const sortie = await optimiserImage(source, 'organizations');
    const meta = await sharp(sortie).metadata();
    expect(meta.format).toBe('webp');
    expect([meta.width, meta.height]).toEqual([512, 256]);
    expect(meta.exif).toBeUndefined();
    expect(sortie.length).toBeLessThan(source.length);
  });

  it("n'agrandit jamais une petite image", async () => {
    const meta = await sharp(
      await optimiserImage(await image(100, 40), 'projects'),
    ).metadata();
    expect([meta.width, meta.height]).toEqual([100, 40]);
  });

  it('rasterise un SVG net, a la taille de la categorie', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 10" width="40" height="10"><rect width="40" height="10" fill="#c00"/></svg>',
    );
    const meta = await sharp(
      await optimiserImage(svg, 'organizations'),
    ).metadata();
    expect(meta.width).toBe(512);
    // Un tres grand SVG ne depasse ni la borne ni la limite de pixels.
    const grand = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="20000" height="20000"><rect width="20000" height="20000" fill="#00c"/></svg>',
    );
    expect(
      (await sharp(await optimiserImage(grand, 'organizations')).metadata())
        .width,
    ).toBe(512);
  });

  it("refuse ce qui n'est pas une image", async () => {
    await expect(
      optimiserImage(
        Buffer.from('<html>pas une image</html>'),
        'organizations',
      ),
    ).rejects.toThrow();
  });
});
