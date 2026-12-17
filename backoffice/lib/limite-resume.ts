"use client";

import { useEffect, useState } from "react";
import { fetchSingleton } from "@/lib/api";
import type { SiteSettingsDto } from "@portfolio/shared-types";

/** Les bornes de l'API pour la description des projets dans le CV. */
export const RESUME_CV_DEFAUT = 300;
export const RESUME_CV_MIN = 50;
export const RESUME_CV_MAX = 1000;

/** Les bornes de l'API pour les missions d'un projet, lignes comprises. */
export const MISSIONS_CV_DEFAUT = 3000;
export const MISSIONS_CV_MIN = 200;
export const MISSIONS_CV_MAX = 10000;

/** Les longueurs maximales reglees dans les reglages du CV : la description
 *  pour le CV et les missions. Les valeurs par defaut le temps du chargement. */
export function useLimitesProjet(): { resume: number; missions: number } {
  const [limites, setLimites] = useState({ resume: RESUME_CV_DEFAUT, missions: MISSIONS_CV_DEFAUT });
  useEffect(() => {
    fetchSingleton<SiteSettingsDto>("site-settings")
      .then((r) =>
        setLimites({
          resume: r.cvResumeMax ?? RESUME_CV_DEFAUT,
          missions: r.cvMissionsMax ?? MISSIONS_CV_DEFAUT,
        }),
      )
      .catch(() => undefined);
  }, []);
  return limites;
}
