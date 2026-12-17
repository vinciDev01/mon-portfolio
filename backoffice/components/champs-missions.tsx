"use client";

const champ = "w-full px-3 py-2 border border-border rounded-md text-sm";

/** Les missions saisies, sans ligne vide : ce que le CV affichera. */
function compter(texte: string): number {
  return texte.split("\n").filter((l) => l.trim()).length;
}

/**
 * Mes missions sur un projet, une par ligne, en francais puis en anglais.
 * Le CV les affiche en sous-puces sous le projet, si son reglage (ou celui de
 * la version) le demande. Une puce ou un tiret tape en debut de ligne est
 * retire au rendu : on peut coller une liste telle quelle.
 */
export function ChampsMissions({
  missions,
  missionsEn,
  onMissions,
  onMissionsEn,
  limite,
}: {
  missions: string;
  missionsEn: string;
  onMissions: (v: string) => void;
  onMissionsEn: (v: string) => void;
  /** La longueur maximale, par langue, reglee dans les reglages du CV. */
  limite: number;
}) {
  const n = compter(missions);
  return (
    <fieldset className="space-y-4 border border-border rounded-md p-4">
      <legend className="text-sm font-semibold px-2">Mes missions sur le projet</legend>
      <div>
        <label htmlFor="projet-missions" className="block text-sm font-medium mb-1">
          Missions
        </label>
        <textarea
          id="projet-missions"
          value={missions}
          onChange={(e) => onMissions(e.target.value)}
          rows={5}
          maxLength={limite}
          placeholder={"Une mission par ligne. Ex :\nConception du schéma de base de données\nDéveloppement de l'API de vérification des attestations"}
          className={champ}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Ce que vous avez fait vous-même, une mission par ligne : le CV les affiche en sous-puces sous le projet.{" "}
          <span className="tabular-nums">
            {n} mission{n > 1 ? "s" : ""} ·{" "}
            <span className={missions.trim().length > limite ? "text-destructive font-medium" : undefined}>
              {missions.length}/{limite}
            </span>
          </span>
        </p>
      </div>
      <div>
        <label htmlFor="projet-missions-en" className="block text-sm font-medium mb-1">
          Missions (anglais)
        </label>
        <textarea
          id="projet-missions-en"
          value={missionsEn}
          onChange={(e) => onMissionsEn(e.target.value)}
          rows={4}
          maxLength={limite}
          placeholder={"Ex :\nDatabase schema design"}
          className={champ}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Pour le CV en anglais. Vide : les missions en français sont reprises.{" "}
          <span className={`tabular-nums ${missionsEn.trim().length > limite ? "text-destructive font-medium" : ""}`}>
            {missionsEn.length}/{limite}
          </span>
        </p>
      </div>
    </fieldset>
  );
}
