import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateOrganizationDto } from '../organizations/dto/create-organization.dto';
import { UpdateSiteSettingsDto } from '../site-settings/dto/update-site-settings.dto';

const erreurs = async <T extends object>(
  cls: new () => T,
  corps: Record<string, unknown>,
) => (await validate(plainToInstance(cls, corps))).map((e) => e.property);

describe('les chemins de fichiers dans les DTO', () => {
  it('refusent une URL externe', async () => {
    expect(
      await erreurs(CreateOrganizationDto, {
        label: 'Oracle',
        logoPath: 'https://traceur.example/p.png',
      }),
    ).toEqual(['logoPath']);
    expect(
      await erreurs(UpdateSiteSettingsDto, {
        seoImagePath: '../../etc/passwd',
      }),
    ).toEqual(['seoImagePath']);
  });

  it('acceptent un fichier stocke, ou rien', async () => {
    expect(
      await erreurs(CreateOrganizationDto, {
        label: 'Oracle',
        logoPath: 'organizations/0bac7b85-1d2e-4f3a-9b8c-7d6e5f4a3b2c.webp',
      }),
    ).toEqual([]);
    expect(await erreurs(CreateOrganizationDto, { label: 'Oracle' })).toEqual(
      [],
    );
  });
});
