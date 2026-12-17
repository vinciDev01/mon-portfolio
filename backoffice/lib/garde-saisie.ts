"use client";

import { useEffect, useRef } from "react";

/**
 * La saisie en cours d'une page, que le menu de gauche doit proteger : tant
 * qu'elle n'est pas enregistree, quitter la page passe par son
 * enregistrement. Une seule page ouverte a la fois, donc une seule garde.
 */
export type Garde = {
  /** Ce qui est en cours de modification, pour le message (« GAD »). */
  nom: string;
  /** Enregistre la saisie ; vrai si l'API l'a acceptee. */
  enregistrer: () => Promise<boolean>;
};

let garde: Garde | null = null;

/** La garde posee par la page ouverte, ou null si rien n'est a enregistrer. */
export function gardeActive(): Garde | null {
  return garde;
}

/**
 * Pose la garde tant que `modifie` est vrai, et la retire sinon ou quand la
 * page se ferme. La fonction d'enregistrement la plus recente est toujours
 * celle appelee : elle change a chaque rendu avec la saisie.
 */
export function useGardeSaisie(modifie: boolean, nom: string, enregistrer: () => Promise<boolean>) {
  const derniere = useRef({ nom, enregistrer });
  useEffect(() => {
    derniere.current = { nom, enregistrer };
  });
  useEffect(() => {
    if (!modifie) return;
    const posee: Garde = {
      get nom() {
        return derniere.current.nom;
      },
      enregistrer: () => derniere.current.enregistrer(),
    };
    garde = posee;
    return () => {
      if (garde === posee) garde = null;
    };
  }, [modifie]);
}
