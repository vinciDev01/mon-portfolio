import { Injectable, NotFoundException } from '@nestjs/common';
import type { CvVersion } from '@prisma/client';
import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Packer,
  Paragraph,
  Tab,
  TabStopType,
  TextRun,
  VerticalPositionRelativeFrom,
  TextWrappingType,
} from 'docx';
import {
  avecBrouillon,
  libresSansMasquees,
  ordonnerSections,
  rangsBase,
  sansMasquees,
  type CleSectionBase,
  type SectionBase,
  type SectionBrouillon,
} from './ordre-sections';
import { grouperTechnologies } from './technologies-cv';
import { choisir, langueCv, TEXTES, type LangueCv } from './langue-cv';
import {
  ligneCours,
  ligneExperience,
  posteDe,
  ordonnerParPeriode,
  projetCv,
  suiteProjet,
  texteSousProjet,
  type ProjetCv,
  lignesFaitA,
} from './contenu-cv';
import {
  hrefDeLien,
  lignesContact,
  disposerEnColonnes,
  libelleContact,
  urlAffichee,
  nomFichier,
  titrePoste,
  type LigneContact,
} from './en-tete';

/** Mise en page, en points PostScript. 56 pt valent environ 2 cm. */
const MARGE = 56;
const CORPS = 10.5;
const TITRE_SECTION = 11;
const NOM = 20;
/** Le poste vise, sous le nom : plus petit que lui, plus grand que le corps. */
const POSTE = 12.5;
/** Les coordonnees, sur une ligne, un cran sous le corps. */
const CONTACT = 9.5;
const INTERLIGNE = 3;
/** Blanc avant un titre de section, en interlignes. */
const AVANT_SECTION = 1.1;
/** Largeur de la colonne des etiquettes (familles de technologies). */
const COLONNE_ETIQUETTE = 108;
/** Retrait des projets sous leur poste, et place de leur puce. */
const RETRAIT_PROJET = 16;
/** Retrait des missions sous leur projet, et place de leur tiret. */
const RETRAIT_MISSION = 12;
/** Cote du QR code du portfolio, en tete a droite (environ 2,3 cm). */
const QR = 66;
/** Blanc entre l'en-tete et le QR code. */
const ECART_QR = 18;
/** Entre un libelle de coordonnee et sa valeur, et entre deux colonnes. */
const ECART_LIBELLE = 9;
const ECART_COLONNES = 26;
/** Le blanc reserve pour signer sous « Fait a ..., le ... » (environ 3,5 cm). */
const ESPACE_SIGNATURE = 100;
/** Le bord bas jusqu'ou le blanc de signature peut descendre (sur la marge). */
const BORD_SIGNATURE = 24;
/** La legende sous le QR code, un cran sous les coordonnees. */
const LEGENDE_QR = 7.5;

/** La colonne des valeurs des coordonnees dans le Word, en twips (2 cm). */
const COLONNE_CONTACT_WORD = 1134;

/** Largeur utile d'une page Word A4 (marges de 1120 twips), pour caler la
 *  periode a droite par une tabulation. */
const LARGEUR_WORD = 11906 - 2 * 1120;

const ENCRE = '#000000';
/** Gris du poste, des coordonnees et du filet : lisible, en retrait du nom. */
const GRIS = '#4A4A4A';
const FILET = '#9A9A9A';

type Polices = { normal: string; gras: string };

/**
 * Le canevas est en serif ; le site, lui, est en sans-serif. Le choix se fait
 * depuis le backoffice (SiteSettings.cvFontFamily) plutot que d'etre fige ici.
 * On se limite aux polices de base du PDF, qui n'ont pas besoin d'etre
 * embarquees : le fichier reste leger et s'ouvre partout.
 */
function choisirPolices(reglage: string | undefined): Polices {
  return reglage === 'sans'
    ? { normal: 'Helvetica', gras: 'Helvetica-Bold' }
    : { normal: 'Times-Roman', gras: 'Times-Bold' };
}

/** Equivalent Word du meme reglage. Word n'a pas les polices de base du PDF. */
function policeWord(reglage: string | undefined): string {
  return reglage === 'sans' ? 'Arial' : 'Times New Roman';
}

/** Document produit : le contenu et le nom sous lequel il se telecharge. */
export type DocumentCv = { contenu: Buffer; nom: string };

@Injectable()
export class CvGeneratorService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Collecte unique, partagee par les deux rendus.
   *
   * C'est ce qui garantit que le PDF et le Word ne divergeront pas : ajouter
   * une rubrique ici la fait apparaitre dans les deux formats.
   */
  /**
   * La version demandee, s'il y en a une : elle fixe aussi la langue. Une
   * version inconnue est un 404, jamais le CV complet a sa place.
   */
  /**
   * L'apercu d'une version en cours de saisie, sans rien enregistrer : la
   * saisie par-dessus la version enregistree (ou une version vide, pour une
   * version a creer).
   */
  async apercuVersion(
    id: string | undefined,
    saisie: Partial<
      Pick<
        CvVersion,
        | 'langue'
        | 'titrePoste'
        | 'presentation'
        | 'sectionsMasquees'
        | 'projetIds'
        | 'technologieIds'
        | 'competenceIds'
        | 'projetsParAnnee'
        | 'afficherMissions'
      >
    >,
  ): Promise<DocumentCv> {
    const base = id ? await this.version(id) : null;
    const vide = (t: string | null | undefined) => t?.trim() || null;
    const version = {
      ...(base ?? {
        id: 'apercu',
        nom: '',
        langue: 'fr',
        titrePoste: null,
        presentation: null,
        sectionsMasquees: [],
        projetIds: [],
        technologieIds: [],
        competenceIds: [],
        projetsParAnnee: null,
        afficherMissions: null,
      }),
      ...Object.fromEntries(
        Object.entries(saisie).filter(([, v]) => v !== undefined),
      ),
    } as CvVersion;
    version.titrePoste = vide(version.titrePoste);
    version.presentation = vide(version.presentation);
    return this.generatePdf(undefined, langueCv(version.langue), version);
  }

  private async version(id: string | undefined): Promise<CvVersion | null> {
    if (!id) return null;
    const v = await this.prisma.cvVersion.findUnique({ where: { id } });
    if (!v) throw new NotFoundException(`Version du CV #${id} introuvable`);
    return v;
  }

  private async collecter(
    brouillon?: SectionBrouillon,
    langue: LangueCv = 'fr',
    version: CvVersion | null = null,
  ) {
    const t = TEXTES[langue];
    // Ce que la version retient ; une liste vide retient tout.
    const retenus = (ids: string[] | undefined) =>
      ids?.length ? new Set(ids) : null;
    const projetsRetenus = retenus(version?.projetIds);
    const competencesRetenues = retenus(version?.competenceIds);
    const [
      personalInfo,
      reglages,
      presentations,
      technologies,
      certifications,
      experiences,
      projets,
      sectionsLibres,
      competencesLibres,
      cours,
    ] = await Promise.all([
      this.prisma.personalInfo.findFirst(),
      this.prisma.siteSettings.findFirst(),
      this.prisma.presentation.findMany({ orderBy: { sortOrder: 'asc' } }),
      // Une technologie decochee « dans le CV » reste au portfolio seulement ;
      // une version qui choisit ses technologies les prend telles quelles.
      this.prisma.technology.findMany({
        where: version?.technologieIds.length
          ? { id: { in: version.technologieIds } }
          : { showInCv: true },
        orderBy: { sortOrder: 'asc' },
        include: { family: true },
      }),
      this.prisma.certification.findMany({
        include: { organization: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.experience.findMany({
        orderBy: { startDate: 'desc' },
        include: {
          projects: {
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              name: true,
              description: true,
              cvSummary: true,
              descriptionEn: true,
              cvSummaryEn: true,
              startDate: true,
              endDate: true,
              missions: true,
              missionsEn: true,
            },
          },
        },
      }),
      this.prisma.project.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.cvSection.findMany({ orderBy: { sortOrder: 'asc' } }),
      // Les competences sans technologie (management...) : les techniques
      // sont deja dans TECHNOLOGIES.
      this.prisma.skill.findMany({
        where: { technologyId: null },
        orderBy: { sortOrder: 'asc' },
        include: { family: true },
      }),
      this.prisma.cours.findMany({
        where: { publique: true },
        orderBy: [{ sortOrder: 'asc' }, { titre: 'asc' }],
        include: { technology: true },
      }),
    ]);

    // Le rang de chaque section de la base : regle au backoffice, ou d'origine.
    const RANG = rangsBase(reglages?.cvRangsBase);
    // Les sections retirees de ce CV : celles de la version, ou a defaut
    // celles du CV general. Cles de la base et identifiants de sections libres.
    const masquees = version
      ? version.sectionsMasquees
      : (reglages?.cvBaseMasquees ?? []);

    const garderProjets = <P extends { id: string }>(liste: P[]) =>
      projetsRetenus ? liste.filter((p) => projetsRetenus.has(p.id)) : liste;
    // Les projets avec leurs annees : choix de la version, ou a defaut du CV.
    const parAnnee =
      version?.projetsParAnnee ?? reglages?.cvProjetsParAnnee ?? false;
    // Les missions des projets : choix de la version, ou a defaut du CV.
    const missions =
      version?.afficherMissions ?? reglages?.cvAfficherMissions ?? true;

    // Sections alimentees par la base
    const base: (SectionBase & { cle: CleSectionBase })[] = [
      {
        cle: 'presentation' as const,
        titre: t.titres.presentation,
        rang: RANG.presentation,
        // Une breve presentation, en paragraphe : pas une liste.
        sansPuce: true,
        lignes: presentations
          .map(
            (p) =>
              choisir(p.description, p.descriptionEn, langue) ??
              p.subtitle ??
              p.title,
          )
          // La presentation propre a la version remplace celle de la base.
          .filter(() => !version?.presentation)
          .concat(version?.presentation ? [version.presentation] : [])
          .filter((l): l is string => Boolean(l)),
      },
      (() => {
        // Une ligne par famille, en deux colonnes ; les lignes en texte
        // seul servent au filtre des sections vides et de repli.
        const paires = grouperTechnologies(
          technologies.map((x) => ({
            label: x.label,
            family: x.family
              ? {
                  name: choisir(x.family.name, x.family.nameEn, langue),
                  sortOrder: x.family.sortOrder,
                }
              : null,
          })),
          t.autres,
        );
        return {
          cle: 'technologies' as const,
          titre: t.titres.technologies,
          rang: RANG.technologies,
          lignes: paires.map((p) =>
            p.etiquette ? `${p.etiquette}${t.deuxPoints}${p.valeur}` : p.valeur,
          ),
          paires,
        };
      })(),
      {
        cle: 'certifications' as const,
        titre: t.titres.certifications,
        rang: RANG.certifications,
        lignes: certifications.map((c) => {
          const annee = c.issueDate
            ? new Date(c.issueDate).getFullYear()
            : null;
          const organisme = c.organization?.label ?? '';
          const suffixe = organisme ? ` - ${organisme}` : '';
          return `${annee ? `${annee}${t.deuxPoints}` : ''}${c.name}${suffixe}`;
        }),
      },
      {
        cle: 'experiences' as const,
        titre: t.titres.experiences,
        rang: RANG.experiences,
        // Ce qui y a ete fait et les projets menes, dans l'entree meme.
        lignes: experiences.map((e) =>
          // Chaque projet avec ce qu'il est, en quelques mots.
          ligneExperience(e, garderProjets(e.projects), langue),
        ),
        // La meme matiere structuree, que les deux rendus dessinent.
        postes: experiences.map((e) =>
          posteDe(e, garderProjets(e.projects), langue, parAnnee, missions),
        ),
      },
      (() => {
        const paires = grouperTechnologies(
          competencesLibres
            .filter(
              (s) => !competencesRetenues || competencesRetenues.has(s.id),
            )
            .map((s) => ({
              label: choisir(s.label, s.labelEn, langue) ?? '',
              family: s.family
                ? {
                    name: choisir(s.family.name, s.family.nameEn, langue),
                    sortOrder: s.family.sortOrder,
                  }
                : null,
            }))
            .filter((s) => s.label),
          t.autres,
        );
        return {
          cle: 'competences' as const,
          titre: t.titres.competences,
          rang: RANG.competences,
          lignes: paires.map((p) =>
            p.etiquette ? `${p.etiquette}${t.deuxPoints}${p.valeur}` : p.valeur,
          ),
          paires,
        };
      })(),
      {
        cle: 'projets' as const,
        titre: t.titres.projets,
        rang: RANG.projets,
        // Les projets d'une experience sont cites sous elle : ici, les autres
        // (personnels, independants), sans doublon.
        lignes: garderProjets(projets)
          .filter((p) => !p.experienceId)
          .map((p, i) => {
            const description = choisir(p.description, p.descriptionEn, langue);
            const detail = description ? `${t.deuxPoints}${description}` : '';
            return `${i + 1}. ${p.name}${detail}`;
          }),
        // En puces, comme sous un poste, avec la description entiere.
        projets: (() => {
          const autres = garderProjets(projets).filter((p) => !p.experienceId);
          return (parAnnee ? ordonnerParPeriode(autres) : autres).map((p) =>
            projetCv(p, true, langue, parAnnee, missions),
          );
        })(),
      },
      {
        cle: 'cours' as const,
        titre: t.titres.cours,
        rang: RANG.cours,
        lignes: cours.map((c) => ligneCours(c, langue)),
      },
    ];

    return {
      // Les mots-cles du fichier, que lisent certains ATS : les technologies
      // et competences retenues dans ce CV.
      motsCles: [
        ...technologies.map((x) => x.label),
        ...competencesLibres
          .filter((x) => !competencesRetenues || competencesRetenues.has(x.id))
          .map((x) => choisir(x.label, x.labelEn, langue) ?? '')
          .filter(Boolean),
      ],
      personalInfo,
      reglages,
      // La mention de fin, pour un CV a signer ; nulle si elle n'est pas
      // demandee au backoffice.
      faitA: reglages?.cvFaitA
        ? {
            lignes: lignesFaitA(reglages.cvLieu, reglages.cvDateFaitA, langue),
            espace: reglages.cvEspaceSignature,
          }
        : null,
      // Les sections de la base retirees du CV depuis le backoffice.
      sections: ordonnerSections(
        // Les sections masquees de la version, ou a defaut le reglage general.
        sansMasquees(base, masquees),
        // Les sections libres retirees de ce CV le sont par leur identifiant,
        // dans la meme liste.
        libresSansMasquees(
          avecBrouillon(
            // Les sections libres dans la langue du CV, francais a defaut.
            sectionsLibres.map((x) => ({
              ...x,
              titre: choisir(x.titre, x.titreEn, langue),
              lignes: choisir(x.lignes, x.lignesEn, langue),
            })),
            brouillon,
          ),
          masquees,
        ),
      ),
      contact: lignesContact(
        personalInfo
          ? {
              nationalite: personalInfo.nationalite,
              adresse: personalInfo.adresse,
              adressePublique: personalInfo.adressePublique,
              phone: personalInfo.phone,
              email: personalInfo.email,
              githubUrl: personalInfo.githubUrl,
              linkedinUrl: personalInfo.linkedinUrl,
              portfolioUrl: reglages?.siteUrl,
            }
          : null,
        langue,
      ),
      // Le QR code du portfolio : seulement si l'adresse existe et que la
      // case est cochee au backoffice. Une image PNG, noir sur blanc.
      qr:
        reglages?.siteUrl?.trim() && reglages.cvAfficherQr
          ? await QRCode.toBuffer(reglages.siteUrl.trim(), {
              type: 'png',
              errorCorrectionLevel: 'M',
              margin: 1,
              width: 360,
              color: { dark: '#000000', light: '#ffffff' },
            })
          : null,
      titre: titrePoste(
        version?.titrePoste ??
          choisir(reglages?.cvJobTitle, reglages?.cvJobTitleEn, langue),
      ),
      langue,
      nomComplet: personalInfo
        ? `${personalInfo.name} ${personalInfo.surname}`.trim()
        : 'Curriculum Vitae',
      nom: personalInfo?.name ?? '',
      prenom: personalInfo?.surname ?? '',
    };
  }

  /** `brouillon` : la section du formulaire, pour l'apercu du backoffice. */
  /** `versionId` : une version du CV, dont la langue prime sur `langue` ;
   *  ou la version elle-meme, en cours de saisie (apercu du backoffice). */
  async generatePdf(
    brouillon?: SectionBrouillon,
    langue: LangueCv = 'fr',
    versionId?: string | CvVersion,
  ): Promise<DocumentCv> {
    const version =
      typeof versionId === 'object' ? versionId : await this.version(versionId);
    if (version) langue = langueCv(version.langue);
    const {
      reglages,
      sections,
      contact,
      titre,
      nomComplet,
      nom,
      prenom,
      qr,
      motsCles,
      faitA,
    } = await this.collecter(brouillon, langue, version);
    const polices = choisirPolices(reglages?.cvFontFamily);

    const contenu = await new Promise<Buffer>((resolve, reject) => {
      // Les metadonnees du fichier et sa langue : lues par les ATS et les
      // moteurs de recherche, elles disent qui, quel poste, quelles
      // competences, meme avant d'ouvrir le document.
      const doc = new PDFDocument({
        margin: MARGE,
        size: 'A4',
        lang: TEXTES[langue].locale,
        displayTitle: true,
        info: {
          Title: `CV - ${nomComplet}`,
          Author: nomComplet,
          Subject: titre ?? '',
          Keywords: motsCles.join(', '),
        },
      });
      const morceaux: Buffer[] = [];
      doc.on('data', (c: Buffer) => morceaux.push(c));
      doc.on('end', () => resolve(Buffer.concat(morceaux)));
      doc.on('error', reject);

      const largeur = doc.page.width - 2 * MARGE;

      // Change de page si un bloc de cette hauteur, qui ne doit pas se
      // couper, depasse le bas de la page. Jamais en haut de page : un bloc
      // plus haut qu'une page s'y coupera de toute facon.
      const garderEnsemble = (hauteur: number) => {
        if (doc.y + hauteur > doc.page.maxY() && doc.y > doc.page.margins.top) {
          doc.addPage();
        }
      };

      // Un projet en puce : le nom en gras, puis ce qu'il est.
      const dessinerProjet = (projet: ProjetCv) => {
        doc.moveDown(0.2);
        // Pas la place d'une ligne en bas de page : le projet passe entier a
        // la page suivante, sinon sa puce resterait seule en bas. Par annee,
        // le nom et la premiere ligne de sa description restent ensemble.
        doc.font(polices.normal).fontSize(CORPS);
        const lignes = projet.aLaLigne && projet.resume ? 2 : 1;
        if (doc.y + lignes * doc.currentLineHeight(true) > doc.page.maxY()) {
          doc.addPage();
        }
        const y = doc.y;
        const x = MARGE + RETRAIT_PROJET;
        const largeurProjet = largeur - RETRAIT_PROJET;
        doc
          .font(polices.normal)
          .fontSize(CORPS)
          .fillColor(ENCRE)
          .text('•', MARGE + 4, y);
        doc
          .font(polices.gras)
          .fillColor(ENCRE)
          .text(projet.nom, x, y, {
            width: largeurProjet,
            lineGap: INTERLIGNE - 2,
            continued: Boolean(
              projet.periode || (projet.resume && !projet.aLaLigne),
            ),
          });
        // Les annees, apres le nom, en caracteres normaux.
        if (projet.periode)
          doc.font(polices.normal).text(` (${projet.periode})`, {
            continued: Boolean(projet.resume && !projet.aLaLigne),
          });
        // Par annee, la description passe sous le nom, alignee sur lui ;
        // sinon elle le suit apres « : ».
        if (projet.resume) {
          if (projet.aLaLigne)
            doc
              .font(polices.normal)
              .text(texteSousProjet(projet.resume), x, doc.y, {
                width: largeurProjet,
                lineGap: INTERLIGNE - 2,
              });
          else
            doc.font(polices.normal).text(suiteProjet(projet.resume, langue));
        }
        // Mes missions, en sous-puces sous le projet : un tiret, le texte
        // aligne a sa droite. Une mission ne se coupe pas entre deux pages.
        const xMission = x + RETRAIT_MISSION;
        const largeurMission = largeurProjet - RETRAIT_MISSION;
        for (const mission of projet.missions ?? []) {
          doc.font(polices.normal).fontSize(CORPS).fillColor(ENCRE);
          garderEnsemble(
            doc.heightOfString(mission, {
              width: largeurMission,
              lineGap: INTERLIGNE - 2,
            }),
          );
          const yMission = doc.y;
          doc.text('-', x + 2, yMission);
          doc.text(mission, xMission, yMission, {
            width: largeurMission,
            lineGap: INTERLIGNE - 2,
          });
        }
      };

      // L'en-tete : a gauche le nom, le poste et les coordonnees ; a droite
      // le QR code du portfolio et sa legende. Le temps de l'en-tete, la
      // marge droite s'elargit de la place du QR code : aucun texte ne passe
      // dessous.
      const hautEntete = doc.y;
      const largeurEntete = qr ? largeur - QR - ECART_QR : largeur;
      let basQr = hautEntete;
      if (qr) {
        const xQr = MARGE + largeur - QR;
        doc.image(qr, xQr, hautEntete, { width: QR, height: QR });
        doc
          .font(polices.normal)
          .fontSize(LEGENDE_QR)
          .fillColor(GRIS)
          .text(TEXTES[langue].legendeQr, xQr - 12, hautEntete + QR + 2, {
            width: QR + 24,
            align: 'center',
          });
        basQr = doc.y;
        doc.page.margins.right = MARGE + QR + ECART_QR;
      }

      doc
        .font(polices.gras)
        .fontSize(NOM)
        .fillColor(ENCRE)
        .text(nomComplet, MARGE, hautEntete, { width: largeurEntete });
      // Le poste vise, sous le nom : c'est la premiere chose que lit un
      // recruteur apres le nom.
      if (titre) {
        doc.moveDown(0.1);
        doc
          .font(polices.normal)
          .fontSize(POSTE)
          .fillColor(GRIS)
          .text(titre, MARGE, doc.y, { width: largeurEntete });
      }

      if (contact.length) {
        doc.moveDown(0.45);
        doc.font(polices.normal).fontSize(CONTACT);
        // Les coordonnees en colonnes alignees, sans separateur : dans chaque
        // colonne, les libelles en gris l'un sous l'autre, les valeurs en
        // noir alignees a leur droite. Deux colonnes si elles tiennent, une
        // sinon ; rien n'est coupe. Les adresses s'affichent courtes et
        // restent cliquables vers l'adresse complete.
        const morceaux = contact.map((l) => ({
          libelle: libelleContact(l),
          texte: l.genre === 'texte' ? l.valeur : urlAffichee(l.url),
          lien: l.genre === 'lien' ? l.url : null,
        }));
        const colonnes = disposerEnColonnes(
          morceaux,
          (m) => (m.libelle ? doc.widthOfString(m.libelle) + ECART_LIBELLE : 0),
          (m) => doc.widthOfString(m.texte),
          largeurEntete,
          ECART_COLONNES,
        );
        const hauteurLigne = doc.currentLineHeight() + 2.5;
        const haut = doc.y;
        let x = MARGE;
        let bas = haut;
        for (const colonne of colonnes) {
          colonne.elements.forEach((m, i) => {
            const y = haut + i * hauteurLigne;
            if (m.libelle)
              doc.fillColor(GRIS).text(m.libelle, x, y, { lineBreak: false });
            const largeurTexte = doc.widthOfString(m.texte);
            doc.fillColor(ENCRE).text(m.texte, x + colonne.libelle, y, {
              lineBreak: false,
              width: largeurTexte + 1,
              ...(m.lien ? { link: hrefDeLien(m.lien) } : {}),
            });
            bas = Math.max(bas, y + hauteurLigne);
          });
          x += colonne.largeur + ECART_COLONNES;
        }
        doc.x = MARGE;
        doc.y = bas;
      }

      // Fin de l'en-tete : la marge reprend sa place, la suite part sous le
      // plus bas du texte et du QR code, avec un blanc avant la premiere
      // section.
      doc.page.margins.right = MARGE;
      doc.x = MARGE;
      doc.y = Math.max(doc.y, basQr) + (qr ? 4 : 0);

      // Sections
      for (const section of sections) {
        doc.moveDown(AVANT_SECTION);
        // Le titre ne reste jamais seul en bas de page : il part avec son
        // filet et au moins deux lignes de contenu.
        doc.font(polices.gras).fontSize(TITRE_SECTION);
        const hauteurTitre = doc.currentLineHeight(true) + 7;
        doc.font(polices.normal).fontSize(CORPS);
        garderEnsemble(hauteurTitre + 2 * doc.currentLineHeight(true));
        doc
          .font(polices.gras)
          .fontSize(TITRE_SECTION)
          .fillColor(ENCRE)
          // toUpperCase() preserve les accents ('é' -> 'É'), et normalise ce
          // qui est saisi au backoffice sans imposer la saisie en capitales.
          .text(section.titre.toUpperCase(), { characterSpacing: 0.6 });
        // Un filet fin sous le titre, sur toute la largeur : il separe les
        // sections sans les encadrer.
        const yFilet = doc.y + 2;
        doc
          .moveTo(MARGE, yFilet)
          .lineTo(MARGE + largeur, yFilet)
          .lineWidth(0.5)
          .strokeColor(FILET)
          .stroke();
        doc.y = yFilet + 5;

        if (section.postes?.length) {
          section.postes.forEach((poste, i) => {
            if (i > 0) doc.moveDown(0.7);
            // L'en-tete et la premiere ligne qui le suit restent ensemble.
            doc.font(polices.normal).fontSize(CORPS);
            garderEnsemble(2 * doc.currentLineHeight(true));
            // L'en-tete : intitule en gras et employeur a gauche, periode en
            // gris calee a droite, sur la meme ligne. La colonne de gauche
            // s'arrete avant la periode pour ne jamais la chevaucher.
            const y = doc.y;
            doc.font(polices.normal).fontSize(CORPS);
            const largeurPeriode = doc.widthOfString(poste.periode);
            doc.fillColor(GRIS).text(poste.periode, MARGE, y, {
              width: largeur,
              align: 'right',
            });
            const basPeriode = doc.y;
            doc
              .font(polices.gras)
              .fillColor(ENCRE)
              .text(poste.intitule, MARGE, y, {
                width: largeur - largeurPeriode - 12,
                continued: true,
              })
              .font(polices.normal)
              .text(`, ${poste.employeur}`);
            doc.y = Math.max(doc.y, basPeriode);
            if (poste.description) {
              doc.moveDown(0.15);
              doc
                .font(polices.normal)
                .fontSize(CORPS)
                .fillColor(ENCRE)
                .text(poste.description, MARGE, doc.y, {
                  width: largeur,
                  lineGap: INTERLIGNE - 2,
                });
            }
            for (const projet of poste.projets) dessinerProjet(projet);
          });
          doc.x = MARGE;
          continue;
        }

        if (section.projets?.length) {
          section.projets.forEach((projet, i) => {
            if (i > 0) doc.moveDown(0.15);
            dessinerProjet(projet);
          });
          doc.x = MARGE;
          continue;
        }

        if (section.paires?.length) {
          // Deux colonnes : l'etiquette en gras, sa valeur a droite. La ligne
          // suivante part sous la plus haute des deux.
          for (const p of section.paires) {
            // La ligne ne se coupe jamais entre deux pages : l'etiquette et
            // sa valeur sont deux textes poses au meme y, et PDFKit les
            // enverrait chacun sur sa propre page. On mesure d'abord la
            // ligne entiere et, si elle depasse le bas, on change de page.
            const hauteur = Math.max(
              p.etiquette === null
                ? 0
                : doc
                    .font(polices.gras)
                    .fontSize(CORPS)
                    .heightOfString(p.etiquette, {
                      width: COLONNE_ETIQUETTE - 8,
                    }),
              doc
                .font(polices.normal)
                .fontSize(CORPS)
                .heightOfString(p.valeur, {
                  width:
                    p.etiquette === null
                      ? largeur
                      : largeur - COLONNE_ETIQUETTE,
                  lineGap: INTERLIGNE - 2,
                }),
            );
            garderEnsemble(hauteur);
            const y = doc.y;
            if (p.etiquette === null) {
              doc
                .font(polices.normal)
                .fontSize(CORPS)
                .fillColor(ENCRE)
                .text(p.valeur, MARGE, y, { width: largeur });
              continue;
            }
            doc
              .font(polices.gras)
              .fontSize(CORPS)
              .fillColor(ENCRE)
              .text(p.etiquette, MARGE, y, {
                width: COLONNE_ETIQUETTE - 8,
              });
            const basEtiquette = doc.y;
            doc
              .font(polices.normal)
              .text(p.valeur, MARGE + COLONNE_ETIQUETTE, y, {
                width: largeur - COLONNE_ETIQUETTE,
                lineGap: INTERLIGNE - 2,
              });
            doc.y = Math.max(doc.y, basEtiquette) + 2;
          }
          doc.x = MARGE;
          continue;
        }

        for (const entree of section.lignes) {
          // Les entrees deja numerotees (« 1. … ») gardent leur numero ;
          // les autres recoivent une puce. Le canevas d'origine affiche un
          // carre, mais c'est un glyphe Wingdings que les lecteurs PDF ne
          // resolvent pas : on utilise une puce encodable en WinAnsi.
          const numerotee = /^\d+\.\s/.test(entree);
          doc
            .font(polices.normal)
            .fontSize(CORPS)
            .fillColor(ENCRE)
            .text(
              numerotee || section.sansPuce ? entree : `• ${entree}`,
              MARGE,
              doc.y,
              {
                width: largeur,
                lineGap: INTERLIGNE - 2,
              },
            );
        }
      }

      // La mention de fin, a droite, apres la derniere section : « Fait a
      // ..., » puis « le ... », et le blanc pour signer s'il est demande. Le
      // bloc ne se coupe jamais entre deux pages.
      if (faitA) {
        // Les deux lignes tiennent dans la page, et le blanc de signature
        // avec elles : il peut empieter sur la marge du bas, vide de toute
        // facon, mais doit rester sur la feuille pour qu'on y signe. Sinon le
        // bloc entier passe a la page suivante.
        doc.font(polices.normal).fontSize(CORPS).fillColor(ENCRE);
        const deuxLignes = 2 * (doc.currentLineHeight() + INTERLIGNE);
        const avant = doc.currentLineHeight() * 1.6;
        const tientPas =
          doc.y + avant + deuxLignes > doc.page.height - MARGE ||
          (faitA.espace &&
            doc.y + avant + deuxLignes + ESPACE_SIGNATURE >
              doc.page.height - BORD_SIGNATURE);
        if (tientPas) doc.addPage();
        else doc.y += avant;
        for (const ligne of faitA.lignes) {
          doc.text(ligne, MARGE, doc.y, {
            width: largeur,
            align: 'right',
            lineGap: INTERLIGNE - 2,
          });
        }
        if (faitA.espace) doc.y += ESPACE_SIGNATURE;
      }

      doc.end();
    });

    return { contenu, nom: nomFichier(nom, prenom, 'pdf', langue) };
  }

  /**
   * Meme structure que le PDF, rendue en Word.
   *
   * On s'appuie sur les vrais styles du document (Title, Heading 1, Normal)
   * plutot que sur du formatage direct : c'est ce qui permet au destinataire
   * de restyler le CV d'un clic, fait fonctionner le volet de navigation, et
   * garde le fichier reellement modifiable.
   */
  async generateDocx(
    langue: LangueCv = 'fr',
    versionId?: string,
  ): Promise<DocumentCv> {
    const version = await this.version(versionId);
    if (version) langue = langueCv(version.langue);
    const {
      reglages,
      sections,
      contact,
      titre,
      nomComplet,
      nom,
      prenom,
      qr,
      motsCles,
      faitA,
    } = await this.collecter(undefined, langue, version);
    const police = policeWord(reglages?.cvFontFamily);

    // Gris du poste et des coordonnees, comme dans le PDF.
    const gris = GRIS.slice(1);
    // Une coordonnee par ligne : le libelle en gris, puis une vraie
    // tabulation, qui aligne toutes les valeurs (le destinataire peut la
    // deplacer). Pas de separateur.
    const paragrapheContact = (l: LigneContact) =>
      new Paragraph({
        spacing: { after: 0 },
        tabStops: [{ type: TabStopType.LEFT, position: COLONNE_CONTACT_WORD }],
        children: [
          new TextRun({
            text: libelleContact(l),
            color: gris,
            size: 19,
          }),
          new TextRun({ children: [new Tab()], size: 19 }),
          ...(l.genre === 'texte'
            ? [new TextRun({ text: l.valeur, size: 19 })]
            : [
                new ExternalHyperlink({
                  link: hrefDeLien(l.url),
                  children: [
                    new TextRun({ text: urlAffichee(l.url), size: 19 }),
                  ],
                }),
              ]),
        ],
      });

    // Un projet en puce Word : le nom en gras, puis ce qu'il est.
    // Puis mes missions, en sous-puces (niveau 1).
    const paragrapheProjet = (projet: ProjetCv): Paragraph[] => [
      new Paragraph({
        bullet: { level: 0 },
        spacing: { after: 40 },
        children: [
          new TextRun({ text: projet.nom, bold: true }),
          ...(projet.periode
            ? [new TextRun({ text: ` (${projet.periode})` })]
            : []),
          // Par annee, la description passe a la ligne, dans la meme puce.
          ...(projet.resume
            ? [
                projet.aLaLigne
                  ? new TextRun({
                      text: texteSousProjet(projet.resume),
                      break: 1,
                    })
                  : new TextRun({ text: suiteProjet(projet.resume, langue) }),
              ]
            : []),
        ],
      }),
      ...(projet.missions ?? []).map(
        (mission) =>
          new Paragraph({
            bullet: { level: 1 },
            spacing: { after: 20 },
            children: [new TextRun({ text: mission })],
          }),
      ),
    ];

    const corps: Paragraph[] = [
      new Paragraph({
        heading: HeadingLevel.TITLE,
        children: [
          // Le QR code du portfolio, flottant en haut a droite : le nom, le
          // poste et les coordonnees le contournent. Word compte en pixels
          // (96 par pouce), le PDF en points (72) : meme taille imprimee.
          ...(qr
            ? [
                new ImageRun({
                  type: 'png',
                  data: qr,
                  transformation: {
                    width: Math.round((QR * 96) / 72),
                    height: Math.round((QR * 96) / 72),
                  },
                  floating: {
                    horizontalPosition: {
                      relative: HorizontalPositionRelativeFrom.MARGIN,
                      align: HorizontalPositionAlign.RIGHT,
                    },
                    verticalPosition: {
                      relative: VerticalPositionRelativeFrom.PARAGRAPH,
                      offset: 0,
                    },
                    wrap: { type: TextWrappingType.SQUARE },
                  },
                }),
              ]
            : []),
          new TextRun(nomComplet),
        ],
      }),
      ...(titre
        ? [
            new Paragraph({
              spacing: { after: 80 },
              children: [new TextRun({ text: titre, size: 25, color: gris })],
            }),
          ]
        : []),
      // Les coordonnees, une par ligne, valeurs alignees.
      ...contact.map(paragrapheContact),
    ];

    for (const section of sections) {
      corps.push(
        new Paragraph({
          text: section.titre.toUpperCase(),
          heading: HeadingLevel.HEADING_1,
        }),
      );
      if (section.postes?.length) {
        for (const poste of section.postes) {
          // L'en-tete : intitule et employeur, periode calee a droite par
          // une vraie tabulation, que le destinataire peut deplacer.
          corps.push(
            new Paragraph({
              spacing: { before: 120, after: 20 },
              keepNext: true,
              tabStops: [{ type: TabStopType.RIGHT, position: LARGEUR_WORD }],
              children: [
                new TextRun({ text: poste.intitule, bold: true }),
                new TextRun({ text: `, ${poste.employeur}` }),
                new TextRun({
                  children: [new Tab(), poste.periode],
                  color: gris,
                }),
              ],
            }),
          );
          if (poste.description) {
            corps.push(
              new Paragraph({
                text: poste.description,
                spacing: { after: 40 },
              }),
            );
          }
          for (const projet of poste.projets)
            corps.push(...paragrapheProjet(projet));
        }
        continue;
      }
      if (section.projets?.length) {
        for (const projet of section.projets)
          corps.push(...paragrapheProjet(projet));
        continue;
      }
      if (section.paires?.length) {
        // Deux colonnes par une tabulation : l'etiquette en gras, sa valeur
        // alignee a droite d'elle. Une vraie tabulation, pas des espaces :
        // le destinataire peut la deplacer.
        for (const p of section.paires) {
          corps.push(
            new Paragraph({
              spacing: { after: 20 },
              tabStops: [
                { type: TabStopType.LEFT, position: COLONNE_ETIQUETTE * 20 },
              ],
              children: p.etiquette
                ? [
                    new TextRun({ text: p.etiquette, bold: true }),
                    new TextRun({ children: [new Tab(), p.valeur] }),
                  ]
                : [new TextRun(p.valeur)],
            }),
          );
        }
        continue;
      }
      for (const entree of section.lignes) {
        // Les entrees deja numerotees gardent leur numero ; les autres
        // recoivent une puce Word, qui reste une vraie liste a puces.
        const numerotee = /^\d+\.\s/.test(entree);
        corps.push(
          new Paragraph({
            text: entree,
            spacing: { after: 0 },
            ...(numerotee || section.sansPuce ? {} : { bullet: { level: 0 } }),
          }),
        );
      }
    }

    // La mention de fin, alignee a droite, et le blanc pour signer. Les deux
    // lignes restent ensemble, et avec le blanc.
    if (faitA) {
      faitA.lignes.forEach((ligne, i) =>
        corps.push(
          new Paragraph({
            text: ligne,
            alignment: AlignmentType.RIGHT,
            keepNext: true,
            keepLines: true,
            spacing: {
              before: i === 0 ? 360 : 0,
              after: i === 1 && faitA.espace ? ESPACE_SIGNATURE * 20 : 0,
            },
          }),
        ),
      );
    }

    const doc = new Document({
      // Les memes metadonnees que le PDF, lues par les ATS.
      title: `CV - ${nomComplet}`,
      creator: nomComplet,
      subject: titre ?? '',
      keywords: motsCles.join(', '),
      styles: {
        default: {
          document: {
            run: { font: police, size: 21 }, // 21 demi-points = 10,5 pt
            paragraph: { spacing: { after: 60 } },
          },
          title: {
            run: { font: police, size: NOM * 2, bold: true, color: '000000' },
            paragraph: {
              spacing: { after: 40 },
              alignment: AlignmentType.LEFT,
            },
          },
          // Le titre de section porte son filet, comme dans le PDF : une
          // bordure de paragraphe, que le destinataire peut restyler.
          heading1: {
            run: {
              font: police,
              size: 22,
              bold: true,
              color: '000000',
              characterSpacing: 12,
            },
            paragraph: {
              spacing: { before: 280, after: 100 },
              border: {
                bottom: {
                  style: BorderStyle.SINGLE,
                  size: 4,
                  color: FILET.slice(1),
                  space: 2,
                },
              },
            },
          },
        },
      },
      sections: [
        {
          properties: {
            page: {
              margin: { top: 1120, bottom: 1120, left: 1120, right: 1120 },
            },
          },
          children: corps,
        },
      ],
    });

    const contenu = await Packer.toBuffer(doc);
    return {
      contenu: Buffer.from(contenu),
      nom: nomFichier(nom, prenom, 'docx', langue),
    };
  }
}
