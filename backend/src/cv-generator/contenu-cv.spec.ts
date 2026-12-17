import {
  periodeProjet,
  ligneCours,
  ligneExperience,
  moisAnnee,
  ordonnerParPeriode,
  posteDe,
  projetCv,
  resumeProjet,
  suiteProjet,
  texteSousProjet,
  missionsDe,
} from './contenu-cv';
import { ordonnerSections } from './ordre-sections';
import { CvGeneratorService } from './cv-generator.service';
import { CLES_SECTIONS_BASE } from './ordre-sections';

/** Un vrai rendu PDF ou Word (polices, QR code) : sous la charge de toute
 *  la suite en parallele, il peut depasser les 5 s par defaut de Jest. */
const RENDU_MS = 20_000;

const exp = {
  role: 'Développeur',
  company: 'OssanAsur',
  description: null as string | null,
  startDate: new Date('2025-07-01T00:00:00.000Z'),
  endDate: new Date('2026-02-01T00:00:00.000Z') as Date | null,
  isCurrent: false,
};

describe('lignes du CV', () => {
  it('date en UTC : le 1er juillet a minuit UTC reste juillet', () => {
    expect(moisAnnee(new Date('2025-07-01T00:00:00.000Z'))).toBe(
      'Juillet 2025',
    );
    expect(moisAnnee(null)).toBe('');
  });

  it('une experience nue : periode, poste, entreprise', () => {
    expect(ligneExperience(exp)).toBe(
      'Juillet 2025 - Février 2026 : Développeur à OssanAsur.',
    );
  });

  it('en cours : jusqu a aujourd hui', () => {
    expect(ligneExperience({ ...exp, isCurrent: true, endDate: null })).toMatch(
      / - aujourd'hui : /,
    );
  });

  it('avec ce qui y a ete fait et ses projets, sans double point', () => {
    const l = ligneExperience(
      { ...exp, description: '  Applications   web et mobiles.' },
      ['AGBLE', 'Dumevi'],
    );
    expect(l).toBe(
      'Juillet 2025 - Février 2026 : Développeur à OssanAsur. Applications web et mobiles. Projets : AGBLE, Dumevi.',
    );
  });

  it('chaque projet d une experience dit ce qu il est, en quelques mots', () => {
    const l = ligneExperience(exp, [
      {
        name: 'OssanFina',
        description:
          'Plateforme de gestion pour institutions de microfinance : clients, credits.',
      },
      { name: 'Sans', description: null },
    ]);
    expect(l).toMatch(
      /Projets : OssanFina \(plateforme de gestion pour institutions de microfinance\), Sans\.$/,
    );
  });

  it('le resume s arrete au premier deux-points ou point, et renonce s il est trop long', () => {
    expect(
      resumeProjet('Gestion des sinistres automobiles : declaration.'),
    ).toBe('gestion des sinistres automobiles');
    expect(resumeProjet('Application mobile. Suite du texte.')).toBe(
      'application mobile',
    );
    expect(resumeProjet('x'.repeat(120))).toBeNull();
    expect(resumeProjet(null)).toBeNull();
  });

  it('une description sans point final en recoit un', () => {
    expect(ligneExperience({ ...exp, description: 'Equipe Agile' })).toMatch(
      /Equipe Agile\.$/,
    );
  });

  it('un cours : titre, technologie, niveau, pages', () => {
    expect(
      ligneCours({
        titre: 'Java pas a pas',
        niveau: 'debutant',
        pages: 120,
        technology: { label: 'Java' },
      }),
    ).toBe('Java pas a pas (Java, niveau débutant, 120 pages)');
    expect(
      ligneCours({
        titre: 'Seul',
        niveau: 'inconnu',
        pages: null,
        technology: null,
      }),
    ).toBe('Seul');
  });

  it('les nouvelles sections se masquent depuis le backoffice comme les autres', () => {
    expect(CLES_SECTIONS_BASE).toEqual(
      expect.arrayContaining([
        'competences',
        'cours',
        'experiences',
        'projets',
      ]),
    );
  });

  it('un poste structure : intitule, employeur, periode, description et projets', () => {
    const p = posteDe(
      { ...exp, isCurrent: true, endDate: null, description: 'Back-ends Java' },
      [
        {
          name: 'OssanFina',
          description: 'Plateforme de microfinance : credits.',
        },
      ],
    );
    expect(p).toEqual({
      intitule: 'Développeur',
      employeur: 'OssanAsur',
      periode: "Juillet 2025 - aujourd'hui",
      description: 'Back-ends Java.',
      // Ses technologies ne sont pas reprises : la section Technologies les dit.
      projets: [{ nom: 'OssanFina', resume: 'plateforme de microfinance' }],
    });
  });

  it('un projet personnel garde sa description entiere ; la suite est ponctuee une fois', () => {
    const p = projetCv(
      { name: 'AGBLE', description: 'Gestion agricole. Suivi des parcelles' },
      true,
    );
    expect(p.resume).toBe('Gestion agricole. Suivi des parcelles.');
    expect(suiteProjet(p.resume)).toBe(
      ' : Gestion agricole. Suivi des parcelles.',
    );
    expect(suiteProjet('plateforme')).toBe(' : plateforme.');
    expect(suiteProjet(null)).toBe('');
  });

  it('la breve description ecrite pour le CV prime, sous un poste comme dans Projets realises', () => {
    const p = {
      name: 'OssanFina',
      description: 'Plateforme de microfinance : credits.',
      cvSummary: '  Digitalisation   de la microfinance ',
    };
    // Sous un poste, apres « Nom : », la minuscule ; dans Projets realises, telle quelle.
    expect(projetCv(p).resume).toBe('digitalisation de la microfinance');
    expect(projetCv(p, true).resume).toBe('Digitalisation de la microfinance');
    expect(suiteProjet(projetCv(p).resume)).toBe(
      ' : digitalisation de la microfinance.',
    );
    // Un sigle garde ses capitales.
    expect(projetCv({ ...p, cvSummary: 'GED des procès-verbaux' }).resume).toBe(
      'GED des procès-verbaux',
    );
    // Vide : le comportement d'avant.
    expect(projetCv({ ...p, cvSummary: '  ' }).resume).toBe(
      'plateforme de microfinance',
    );
  });

  it('une section sans puce le reste jusqu au rendu', () => {
    const [s] = ordonnerSections(
      [
        {
          titre: 'PRESENTATION',
          lignes: ['Breve presentation.'],
          rang: 10,
          sansPuce: true,
        },
      ],
      [],
    );
    expect(s.sansPuce).toBe(true);
  });

  it('les postes passent jusqu au rendu', () => {
    const postes = [posteDe(exp)];
    const [s] = ordonnerSections(
      [{ titre: 'EXP', lignes: ['x'], rang: 20, postes }],
      [],
    );
    expect(s.postes).toEqual(postes);
  });
});

describe('rendu des experiences', () => {
  const vide = () => ({
    findMany: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
  });
  const base = () => ({
    personalInfo: vide(),
    siteSettings: vide(),
    presentation: vide(),
    technology: vide(),
    certification: vide(),
    cvSection: vide(),
    skill: vide(),
    cours: vide(),
    project: {
      findMany: jest.fn().mockResolvedValue([
        {
          name: 'AGBLE',
          description: 'Gestion agricole.',
          experienceId: null,
          technologies: [{ technology: { label: 'Flutter' } }],
        },
        {
          name: 'OssanFina',
          description: 'Microfinance.',
          experienceId: 'e1',
          technologies: [],
        },
      ]),
    },
    experience: {
      findMany: jest.fn().mockResolvedValue([
        {
          ...exp,
          isCurrent: true,
          endDate: null,
          description: 'Conception et developpement.',
          projects: [
            {
              name: 'OssanFina',
              description: 'Plateforme de microfinance : credits.',
              technologies: [{ technology: { label: 'React' } }],
            },
            { name: 'GAD', description: null, technologies: [] },
          ],
        },
      ]),
    },
  });

  it(
    'le PDF et le Word se generent avec postes et projets',
    async () => {
      const service = new CvGeneratorService(base() as never);
      const pdf = await service.generatePdf();
      expect(pdf.contenu.subarray(0, 4).toString()).toBe('%PDF');
      const docx = await service.generateDocx();
      // Un .docx est une archive zip.
      expect(docx.contenu.subarray(0, 2).toString()).toBe('PK');
    },
    RENDU_MS,
  );

  it('ne demande plus les technologies des projets', async () => {
    const prisma = base();
    await new CvGeneratorService(prisma as never).generatePdf();
    const [appel] = prisma.experience.findMany.mock.calls[0] as [
      { include: { projects: { select: Record<string, unknown> } } },
    ];
    expect(appel.include.projects.select.technologies).toBeUndefined();
    expect(appel.include.projects.select.cvSummary).toBe(true);
  });
});

describe('QR code du portfolio', () => {
  const vide = () => ({
    findMany: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
  });
  const avecReglages = (reglages: Record<string, unknown> | null) => ({
    personalInfo: {
      findFirst: jest.fn().mockResolvedValue({
        name: 'BENYO',
        surname: 'Fanuel',
        adressePublique: false,
        email: 'a@b.c',
      }),
    },
    siteSettings: { findFirst: jest.fn().mockResolvedValue(reglages) },
    presentation: vide(),
    technology: vide(),
    certification: vide(),
    experience: vide(),
    project: vide(),
    cvSection: vide(),
    skill: vide(),
    cours: vide(),
  });
  /** Le nombre d'images d'un PDF : chaque image est un XObject de sous-type Image. */
  const images = (pdf: Buffer) =>
    (pdf.toString('latin1').match(/\/Subtype\s*\/Image/g) ?? []).length;

  it(
    'imprime le QR code quand l adresse existe et que la case est cochee',
    async () => {
      const service = new CvGeneratorService(
        avecReglages({
          siteUrl: 'https://fanuel.dev',
          cvAfficherQr: true,
        }) as never,
      );
      // PDFKit range un PNG en image et masque de transparence : au moins une.
      expect(images((await service.generatePdf()).contenu)).toBeGreaterThan(0);
      const docx = (await service.generateDocx()).contenu;
      // L'image est rangee dans l'archive Word.
      expect(docx.toString('latin1')).toMatch(/word\/media\/[^"]+\.png/);
    },
    RENDU_MS,
  );

  it(
    'pas de QR code si la case est decochee, ni sans adresse',
    async () => {
      const decoche = new CvGeneratorService(
        avecReglages({
          siteUrl: 'https://fanuel.dev',
          cvAfficherQr: false,
        }) as never,
      );
      expect(images((await decoche.generatePdf()).contenu)).toBe(0);
      const sansAdresse = new CvGeneratorService(
        avecReglages({ siteUrl: null, cvAfficherQr: true }) as never,
      );
      expect(images((await sansAdresse.generatePdf()).contenu)).toBe(0);
    },
    RENDU_MS,
  );
});

describe('projets par annee', () => {
  const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

  it('donne la periode du projet, au mois pres', () => {
    expect(periodeProjet(d('2024-03-01'), d('2024-09-15'))).toBe(
      'Mars 2024 - Septembre 2024',
    );
    expect(periodeProjet(d('2024-03-01'), d('2024-03-20'))).toBe('Mars 2024');
    expect(periodeProjet(d('2025-09-01'), null)).toBe(
      "Septembre 2025 - aujourd'hui",
    );
    expect(periodeProjet(d('2025-09-01'), null, 'en')).toBe(
      'September 2025 - Present',
    );
    expect(periodeProjet(null, d('2026-01-01'))).toBe('');
  });

  it('range du plus recent au plus ancien, les non dates a la fin', () => {
    const liste = [
      { nom: 'sans date A' },
      { nom: 'ancien', startDate: d('2024-03-01') },
      { nom: 'recent', startDate: d('2026-04-01') },
      { nom: 'sans date B', startDate: null },
    ];
    expect(ordonnerParPeriode(liste).map((p) => p.nom)).toEqual([
      'recent',
      'ancien',
      'sans date A',
      'sans date B',
    ]);
    expect(liste[0].nom).toBe('sans date A');
  });

  it('ajoute la periode au projet seulement sur demande', () => {
    const p = {
      name: 'OssanFina',
      description: 'Plateforme de microfinance.',
      startDate: d('2025-09-01'),
    };
    expect(projetCv(p).periode).toBeUndefined();
    expect(projetCv(p, false, 'fr', true).periode).toBe(
      "Septembre 2025 - aujourd'hui",
    );
    expect(
      projetCv({ ...p, startDate: null }, false, 'fr', true).periode,
    ).toBeUndefined();
  });

  it('par annee, la description passe a la ligne, avec sa majuscule', () => {
    const p = {
      name: 'OssanFina',
      description: 'Plateforme de microfinance.',
      cvSummary: 'digitalisation des institutions de microfinance',
      startDate: d('2025-09-01'),
    };
    // Tel quel : la description suit le nom, en minuscule.
    expect(projetCv(p).aLaLigne).toBeUndefined();
    expect(projetCv(p).resume).toBe(
      'digitalisation des institutions de microfinance',
    );
    // Par annee : a la ligne, phrase autonome.
    const parAnnee = projetCv(p, false, 'fr', true);
    expect(parAnnee.aLaLigne).toBe(true);
    expect(parAnnee.resume).toBe(
      'Digitalisation des institutions de microfinance',
    );
    expect(texteSousProjet(parAnnee.resume)).toBe(
      'Digitalisation des institutions de microfinance.',
    );
    expect(texteSousProjet('Fini !')).toBe('Fini !');
    expect(texteSousProjet(null)).toBe('');
    // Un projet sans date suit la meme presentation que ses voisins.
    expect(
      projetCv({ ...p, startDate: null }, false, 'fr', true).aLaLigne,
    ).toBe(true);
  });

  it('decoupe les missions, une par ligne, sans puce ni ligne vide', () => {
    expect(missionsDe(null)).toEqual([]);
    expect(missionsDe('  ')).toEqual([]);
    expect(
      missionsDe(
        '- Conception de l API\n\n• Revue de code \n* Tests;\r\nDeploiement',
      ),
    ).toEqual(['Conception de l API', 'Revue de code', 'Tests', 'Deploiement']);
  });

  it('ajoute les missions au projet seulement sur demande, dans sa langue', () => {
    const p = {
      name: 'GAD',
      description: 'Attestations.',
      missions: 'Conception du schema\nAPI de verification',
      missionsEn: 'Schema design',
    };
    expect(projetCv(p).missions).toBeUndefined();
    expect(projetCv(p, false, 'fr', false, true).missions).toEqual([
      'Conception du schema',
      'API de verification',
    ]);
    expect(projetCv(p, false, 'en', false, true).missions).toEqual([
      'Schema design',
    ]);
    // Rien de saisi : pas de liste vide.
    expect(
      projetCv({ ...p, missions: null }, false, 'fr', false, true).missions,
    ).toBeUndefined();
    // Sous un poste aussi, quand la version le demande.
    const e = {
      role: 'Ingenieur',
      company: 'X',
      description: null,
      startDate: d('2025-07-01'),
      endDate: null,
      isCurrent: true,
    };
    expect(posteDe(e, [p], 'fr', false, true).projets[0].missions).toEqual([
      'Conception du schema',
      'API de verification',
    ]);
    expect(posteDe(e, [p]).projets[0].missions).toBeUndefined();
  });

  it('un poste par annee range ses projets', () => {
    const e = {
      role: 'Ingenieur',
      company: 'X',
      description: null,
      startDate: d('2025-07-01'),
      endDate: null,
      isCurrent: true,
    };
    const projets = [
      { name: 'A', description: null, startDate: d('2025-09-01') },
      { name: 'B', description: null, startDate: d('2026-04-01') },
    ];
    expect(posteDe(e, projets).projets.map((p) => p.nom)).toEqual(['A', 'B']);
    expect(
      posteDe(e, projets, 'fr', true).projets.map((p) => [p.nom, p.periode]),
    ).toEqual([
      ['B', "Avril 2026 - aujourd'hui"],
      ['A', "Septembre 2025 - aujourd'hui"],
    ]);
  });
});
