/**
 * La longueur de la description ecrite pour le CV, reglable dans les
 * reglages du CV. L'API refuse au-dela du plafond quel que soit le reglage ;
 * le reglage, lui, est verifie a l'enregistrement du projet.
 */
export const RESUME_CV_DEFAUT = 300;
export const RESUME_CV_MIN = 50;
export const RESUME_CV_MAX = 1000;

const CHAMPS = ['cvSummary', 'cvSummaryEn'] as const;
type ChampResume = (typeof CHAMPS)[number];

/** Les champs dont le texte, sans les espaces autour, depasse la limite. */
export function resumesTropLongs(
  dto: Partial<Record<ChampResume, string | null>>,
  limite: number,
): ChampResume[] {
  return CHAMPS.filter((c) => (dto[c]?.trim().length ?? 0) > limite);
}

/** La longueur des missions d'un projet (toutes lignes comprises), reglable
 *  de la meme facon. */
export const MISSIONS_CV_DEFAUT = 3000;
export const MISSIONS_CV_MIN = 200;
export const MISSIONS_CV_MAX = 10000;

const CHAMPS_MISSIONS = ['missions', 'missionsEn'] as const;
type ChampMissions = (typeof CHAMPS_MISSIONS)[number];

/** Les champs de missions dont le texte, sans les espaces autour, depasse
 *  la limite. */
export function missionsTropLongues(
  dto: Partial<Record<ChampMissions, string | null>>,
  limite: number,
): ChampMissions[] {
  return CHAMPS_MISSIONS.filter((c) => (dto[c]?.trim().length ?? 0) > limite);
}
