"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fetchEntities, fetchSingleton, updateSingleton } from "@/lib/api";
import {
  MISSIONS_CV_DEFAUT,
  MISSIONS_CV_MAX,
  MISSIONS_CV_MIN,
  RESUME_CV_DEFAUT,
  RESUME_CV_MAX,
  RESUME_CV_MIN,
} from "@/lib/limite-resume";
import { TelechargementCv } from "@/components/telechargement-cv";
import type { ProjectRawDto, SiteSettingsDto } from "@portfolio/shared-types";

type Reglages = Pick<
  SiteSettingsDto,
  "cvFontFamily" | "siteUrl" | "cvAfficherQr" | "showCvDownload" | "cvFaitA" | "cvLieu" | "cvDateFaitA" | "cvEspaceSignature" | "cvProjetsParAnnee" | "cvAfficherMissions" | "cvResumeMax" | "cvMissionsMax"
>;

const champ = "w-full px-3 py-2 border border-border rounded-md text-sm";

/**
 * Pourquoi un reglage est grise, et comment le debloquer : un message visible
 * sous le reglage, lie a lui par `id` (aria-describedby), avec le geste qui
 * leve la condition.
 */
function Condition({
  id,
  children,
  action,
  surAction,
}: {
  id: string;
  children: React.ReactNode;
  action: string;
  surAction: () => void;
}) {
  return (
    <div
      id={id}
      role="note"
      className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <span className="flex-1 min-w-48">{children}</span>
      <button
        type="button"
        onClick={surAction}
        className="shrink-0 rounded border border-current px-2 py-0.5 font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40"
      >
        {action}
      </button>
    </div>
  );
}

/** Amene le champ a l'ecran et y place le curseur. */
function allerAuChamp(id: string) {
  const champ = document.getElementById(id);
  champ?.scrollIntoView({ behavior: "smooth", block: "center" });
  champ?.focus({ preventScroll: true });
}

/**
 * Les reglages du CV telechargeable, sur la page des sections du CV : la
 * police, l'adresse du portfolio et son QR code, la publication sur le site,
 * et le telechargement. Chaque reglage s'enregistre aussitot (l'adresse, par
 * son bouton) ; `surEnregistrement` regenere alors l'apercu.
 */
export function ReglagesCv({ surEnregistrement }: { surEnregistrement: () => void }) {
  const [reglages, setReglages] = useState<Reglages | null>(null);
  const [adresse, setAdresse] = useState("");
  // Le lieu et la date du « Fait a » : enregistres ensemble, par leur bouton.
  const [lieu, setLieu] = useState("");
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSingleton<SiteSettingsDto>("site-settings")
      .then((r) => {
        setReglages({
          cvFontFamily: r.cvFontFamily,
          cvFaitA: r.cvFaitA,
          cvLieu: r.cvLieu,
          cvDateFaitA: r.cvDateFaitA,
          cvEspaceSignature: r.cvEspaceSignature,
          cvProjetsParAnnee: r.cvProjetsParAnnee,
          cvAfficherMissions: r.cvAfficherMissions,
          cvResumeMax: r.cvResumeMax,
          cvMissionsMax: r.cvMissionsMax,
          siteUrl: r.siteUrl,
          cvAfficherQr: r.cvAfficherQr,
          showCvDownload: r.showCvDownload,
        });
        setAdresse(r.siteUrl ?? "");
        setLieu(r.cvLieu ?? "");
        // L'API rend une date complete : le champ n'en garde que le jour.
        setDate(r.cvDateFaitA ? r.cvDateFaitA.slice(0, 10) : "");
      })
      .catch(() => toast.error("Erreur de chargement des réglages du CV"));
  }, []);

  /** Enregistre un reglage ; vrai si l'API l'a accepte. */
  async function enregistrer(partiel: Partial<Reglages>, message: string): Promise<boolean> {
    if (!reglages) return false;
    setSaving(true);
    try {
      await updateSingleton("site-settings", partiel);
      setReglages({ ...reglages, ...partiel });
      toast.success(message);
      surEnregistrement();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur d'enregistrement");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Arrivee par le bouton « Parametrage » de la liste des projets : la page
  // defile jusqu'aux limites une fois les reglages affiches (l'ancre n'existe
  // pas encore quand le navigateur la cherche).
  const charge = reglages !== null;
  useEffect(() => {
    if (!charge || window.location.hash !== "#limites-projets") return;
    const bloc = document.getElementById("limites-projets");
    bloc?.scrollIntoView({ block: "start" });
    document.getElementById("cv-resume-max")?.focus({ preventScroll: true });
  }, [charge]);

  if (!reglages) return null;

  const adresseModifiee = adresse.trim() !== (reglages.siteUrl ?? "");

  return (
    <fieldset className="mb-8 max-w-2xl border border-border rounded-md p-4 space-y-4">
      <legend className="text-sm font-semibold px-2">CV téléchargeable</legend>

      <div>
        <label htmlFor="cv-police" className="block text-sm font-medium mb-1">Police du CV</label>
        <select
          id="cv-police"
          value={reglages.cvFontFamily}
          disabled={saving}
          onChange={(e) => enregistrer({ cvFontFamily: e.target.value }, "Police du CV enregistrée")}
          className={`${champ} bg-background`}
        >
          <option value="serif">Serif (Times)</option>
          <option value="sans">Sans-serif (Helvetica)</option>
        </select>
        <p className="text-xs text-muted-foreground mt-1">
          Le serif suit le canevas d&apos;origine du CV ; le sans-serif s&apos;accorde avec la police du site.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const valeur = adresse.trim();
          if (valeur && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(valeur)) {
            toast.error("L'adresse doit être complète et commencer par http:// ou https://");
            return;
          }
          void enregistrer({ siteUrl: valeur || null }, valeur ? "Adresse du portfolio enregistrée" : "Adresse du portfolio retirée");
        }}
      >
        <label htmlFor="site-url" className="block text-sm font-medium mb-1">Adresse publique du portfolio</label>
        <div className="flex gap-2">
          <input
            id="site-url"
            type="url"
            value={adresse}
            onChange={(e) => setAdresse(e.target.value)}
            placeholder="https://fanuel-benyo.dev"
            className="flex-1 px-3 py-2 border border-border rounded-md text-sm"
          />
          <button
            type="submit"
            disabled={saving || !adresseModifiee}
            className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm hover:bg-primary/90 disabled:opacity-50"
          >
            Enregistrer
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Ajoutée aux coordonnées du CV, en lien. Vide : ni lien ni QR code.
        </p>
      </form>

      {/* Les limites de saisie des projets : la liste des projets y renvoie
          par son bouton « Paramétrage » (#limites-projets). */}
      <fieldset id="limites-projets" className="space-y-4 scroll-mt-6">
        <legend className="text-sm font-medium mb-1">Limites de saisie des projets</legend>
        <ChampLimite
          id="cv-resume-max"
          libelle="Description pour le CV"
          aide={`La « Description pour le CV » de chaque projet, en français comme en anglais. Entre ${RESUME_CV_MIN} et ${RESUME_CV_MAX} ; ${RESUME_CV_DEFAUT} par défaut.`}
          valeur={reglages.cvResumeMax}
          min={RESUME_CV_MIN}
          max={RESUME_CV_MAX}
          pas={10}
          desactive={saving}
          enregistrer={(v) => enregistrer({ cvResumeMax: v }, `Description pour le CV limitée à ${v} caractères`)}
          depasse={(p, v) => (p.cvSummary?.trim().length ?? 0) > v || (p.cvSummaryEn?.trim().length ?? 0) > v}
        />
        <ChampLimite
          id="cv-missions-max"
          libelle="Missions d'un projet"
          aide={`Toutes les missions d'un projet ensemble, lignes comprises, en français comme en anglais. Entre ${MISSIONS_CV_MIN} et ${MISSIONS_CV_MAX} ; ${MISSIONS_CV_DEFAUT} par défaut.`}
          valeur={reglages.cvMissionsMax}
          min={MISSIONS_CV_MIN}
          max={MISSIONS_CV_MAX}
          pas={100}
          desactive={saving}
          enregistrer={(v) => enregistrer({ cvMissionsMax: v }, `Missions limitées à ${v} caractères`)}
          depasse={(p, v) => (p.missions?.trim().length ?? 0) > v || (p.missionsEn?.trim().length ?? 0) > v}
        />
      </fieldset>

      <fieldset className="text-sm">
        <legend className="font-medium mb-1">Présentation des projets</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {[
            { valeur: false, libelle: "Tels quels", aide: "dans l'ordre du backoffice" },
            { valeur: true, libelle: "Par année", aide: "avec leur période, du plus récent au plus ancien" },
          ].map((o) => (
            <label key={String(o.valeur)} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="cv-projets-par-annee"
                checked={reglages.cvProjetsParAnnee === o.valeur}
                disabled={saving}
                onChange={() =>
                  enregistrer(
                    { cvProjetsParAnnee: o.valeur },
                    o.valeur ? "Projets présentés par année" : "Projets présentés tels quels",
                  )
                }
              />
              {o.libelle}
              <span className="text-xs text-muted-foreground">({o.aide})</span>
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Par année : « OssanFina (Septembre 2025 - aujourd&apos;hui) », puis sa description à la ligne. Un projet sans
          date de début n&apos;a pas de période et passe en dernier. Chaque version du CV peut choisir autrement.
        </p>
      </fieldset>

      <div>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={reglages.cvAfficherMissions}
            disabled={saving}
            onChange={(e) =>
              enregistrer(
                { cvAfficherMissions: e.target.checked },
                e.target.checked ? "Missions affichées dans le CV" : "Missions masquées dans le CV",
              )
            }
          />
          <span>
            <span className="font-medium">Afficher mes missions sous chaque projet</span>
            <span className="block text-xs text-muted-foreground">
              En sous-puces, telles que saisies dans la fiche du projet. Chaque version du CV peut choisir autrement.
            </span>
          </span>
        </label>
      </div>

      <div>
        <label className={`flex items-start gap-3 text-sm ${reglages.siteUrl ? "" : "opacity-60"}`}>
          <input
            type="checkbox"
            checked={reglages.cvAfficherQr}
            disabled={saving || !reglages.siteUrl}
            aria-describedby={reglages.siteUrl ? undefined : "condition-qr"}
            onChange={(e) =>
              enregistrer({ cvAfficherQr: e.target.checked }, e.target.checked ? "QR code ajouté au CV" : "QR code retiré du CV")
            }
            className="mt-1"
          />
          <span>
            <span className="font-medium">Afficher le QR code du portfolio dans le CV</span>
            <span className="block text-xs text-muted-foreground mt-1">
              En haut à droite du CV : un recruteur qui l&apos;imprime ouvre le portfolio d&apos;un coup de téléphone.
            </span>
          </span>
        </label>
        {!reglages.siteUrl && (
          <Condition id="condition-qr" action="Renseigner l'adresse" surAction={() => allerAuChamp("site-url")}>
            Indisponible tant que l&apos;adresse publique du portfolio est vide : le QR code mène à cette adresse.
            Saisissez-la puis enregistrez-la, la case s&apos;activera.
          </Condition>
        )}
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={reglages.showCvDownload}
          disabled={saving}
          onChange={(e) =>
            enregistrer(
              { showCvDownload: e.target.checked },
              e.target.checked ? "CV proposé sur le site" : "CV retiré du site",
            )
          }
          className="mt-1"
        />
        <span>
          <span className="font-medium">Proposer le téléchargement du CV sur le site</span>
          <span className="block text-xs text-muted-foreground mt-1">
            Décoché, aucun bouton n&apos;apparaît et l&apos;adresse de téléchargement répond « introuvable ». Coché, les
            visiteurs peuvent récupérer votre CV <strong>au format Word uniquement</strong>. Le PDF reste réservé au
            backoffice.
          </span>
        </span>
      </label>

      <fieldset className="pt-2 border-t border-border space-y-3">
        <legend className="sr-only">Lieu, date et signature</legend>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={reglages.cvFaitA}
            disabled={saving}
            onChange={(e) =>
              enregistrer({ cvFaitA: e.target.checked }, e.target.checked ? "« Fait à … le … » ajouté au CV" : "« Fait à … le … » retiré du CV")
            }
            className="mt-1"
          />
          <span>
            <span className="font-medium">Terminer le CV par « Fait à …, le … »</span>
            <span className="block text-xs text-muted-foreground mt-1">
              En bas à droite, pour un CV à dater et à signer. Sans lieu, une ligne en pointillés à remplir à la main ;
              sans date, celle du jour où le CV est généré.
            </span>
          </span>
        </label>

        <form
          className={reglages.cvFaitA ? "" : "opacity-50"}
          onSubmit={(e) => {
            e.preventDefault();
            void enregistrer(
              { cvLieu: lieu.trim() || null, cvDateFaitA: date || null },
              "Lieu et date enregistrés",
            );
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
            <div>
              <label htmlFor="cv-lieu" className="block text-sm font-medium mb-1">Fait à</label>
              <input
                id="cv-lieu"
                type="text"
                maxLength={80}
                value={lieu}
                onChange={(e) => setLieu(e.target.value)}
                disabled={!reglages.cvFaitA}
                placeholder="Vide : …………… à remplir"
                className={champ}
              />
            </div>
            <div>
              <label htmlFor="cv-date" className="block text-sm font-medium mb-1">Le</label>
              <input
                id="cv-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={!reglages.cvFaitA}
                className={champ}
              />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={
                saving ||
                !reglages.cvFaitA ||
                (lieu.trim() === (reglages.cvLieu ?? "") && date === (reglages.cvDateFaitA?.slice(0, 10) ?? ""))
              }
              className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm hover:bg-primary/90 disabled:opacity-50"
            >
              Enregistrer
            </button>
            {date && reglages.cvFaitA && (
              <button
                type="button"
                onClick={() => setDate("")}
                className="text-xs underline underline-offset-2 text-muted-foreground hover:text-foreground"
              >
                Date du jour à chaque génération
              </button>
            )}
          </div>
        </form>

        {!reglages.cvFaitA && (
          <Condition
            id="condition-fait-a"
            action="Activer « Fait à »"
            surAction={() => enregistrer({ cvFaitA: true }, "« Fait à … le … » ajouté au CV")}
          >
            Le lieu, la date et l&apos;espace de signature ne servent qu&apos;avec « Fait à …, le … » : cochez
            d&apos;abord la case ci-dessus.
          </Condition>
        )}

        <label className={`flex items-start gap-3 text-sm ${reglages.cvFaitA ? "" : "opacity-50"}`}>
          <input
            type="checkbox"
            aria-describedby={reglages.cvFaitA ? undefined : "condition-fait-a"}
            checked={reglages.cvEspaceSignature}
            disabled={saving || !reglages.cvFaitA}
            onChange={(e) =>
              enregistrer(
                { cvEspaceSignature: e.target.checked },
                e.target.checked ? "Espace de signature réservé" : "Espace de signature retiré",
              )
            }
            className="mt-1"
          />
          <span>
            <span className="font-medium">Réserver un espace pour signer</span>
            <span className="block text-xs text-muted-foreground mt-1">Environ 3,5 cm de blanc sous la date.</span>
          </span>
        </label>
      </fieldset>

      <div className="pt-2 border-t border-border">
        <p className="text-sm font-medium mb-2">Récupérer le CV</p>
        <p className="text-xs text-muted-foreground mb-3">
          Généré à l&apos;instant depuis vos données. Le PDF n&apos;est jamais accessible aux visiteurs.
        </p>
        <TelechargementCv />
      </div>
    </fieldset>
  );
}

/**
 * Une limite de longueur, enregistree par son bouton. Apres l'enregistrement,
 * les projets deja saisis qui la depassent sont signales : ils ne sont pas
 * coupes, mais devront etre raccourcis avant leur prochain enregistrement.
 */
function ChampLimite({
  id,
  libelle,
  aide,
  valeur,
  min,
  max,
  pas,
  desactive,
  enregistrer,
  depasse,
}: {
  id: string;
  libelle: string;
  aide: string;
  valeur: number;
  min: number;
  max: number;
  pas: number;
  desactive: boolean;
  enregistrer: (v: number) => Promise<boolean>;
  depasse: (p: ProjectRawDto, v: number) => boolean;
}) {
  const [saisie, setSaisie] = useState(String(valeur));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const v = Number(saisie);
        if (!Number.isInteger(v) || v < min || v > max) {
          toast.error(`La limite doit être un nombre entier entre ${min} et ${max}`);
          return;
        }
        if (!(await enregistrer(v))) return;
        const projets = await fetchEntities<ProjectRawDto>("projects").catch(() => []);
        const trop = projets.filter((p) => depasse(p, v));
        if (trop.length)
          toast.warning(
            `${trop.length} projet${trop.length > 1 ? "s dépassent" : " dépasse"} cette limite : ${trop.map((p) => p.name).join(", ")}. À raccourcir avant leur prochain enregistrement.`,
            { duration: 10000 },
          );
      }}
    >
      <label htmlFor={id} className="block text-sm font-medium mb-1">
        {libelle}
      </label>
      <div className="flex gap-2 items-center">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={pas}
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          className="w-28 px-3 py-2 border border-border rounded-md text-sm tabular-nums"
        />
        <span className="text-sm text-muted-foreground">caractères au plus</span>
        <button
          type="submit"
          disabled={desactive || saisie === String(valeur)}
          className="ml-auto px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm hover:bg-primary/90 disabled:opacity-50"
        >
          Enregistrer
        </button>
      </div>
      <p className="text-xs text-muted-foreground mt-1">{aide}</p>
    </form>
  );
}
