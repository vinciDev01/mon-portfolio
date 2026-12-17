"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { fetchEntity, updateEntity, fetchEntities } from "@/lib/api";
import { ChampsMissions } from "@/components/champs-missions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ImageUpload } from "@/components/image-upload";
import { useLimitesProjet } from "@/lib/limite-resume";
import { toast } from "sonner";
import { useGardeSaisie } from "@/lib/garde-saisie";
import type { ExperienceDto, ProjectRawDto, TechnologyDto } from "@portfolio/shared-types";

interface CollaboratorRow {
  firstName: string;
  lastName: string;
  email: string;
  linkedinUrl: string;
}

const emptyCollaborator = (): CollaboratorRow => ({
  firstName: "",
  lastName: "",
  email: "",
  linkedinUrl: "",
});

type Saisie = {
  name: string;
  description: string;
  cvSummary: string;
  descriptionEn: string;
  cvSummaryEn: string;
  missions: string;
  missionsEn: string;
  photo1Path: string | null;
  photo2Path: string | null;
  demoUrl: string;
  projectUrl: string;
  targetAudience: string;
  startDate: string;
  endDate: string;
  experienceId: string;
  technologyIds: string[];
  collaborators: CollaboratorRow[];
  sortOrder: number;
};

/** Le corps envoye a l'API. Il sert aussi a reperer une modification : la
 *  saisie differe de ce qui a ete charge si son corps differe. */
function corpsDe(v: Saisie) {
  return {
    name: v.name,
    description: v.description || null,
    cvSummary: v.cvSummary.trim() || null,
    descriptionEn: v.descriptionEn.trim() || null,
    cvSummaryEn: v.cvSummaryEn.trim() || null,
    missions: v.missions.trim() || null,
    missionsEn: v.missionsEn.trim() || null,
    photo1Path: v.photo1Path,
    photo2Path: v.photo2Path,
    demoUrl: v.demoUrl || null,
    projectUrl: v.projectUrl || null,
    targetAudience: v.targetAudience || null,
    startDate: v.startDate || null,
    endDate: v.endDate || null,
    experienceId: v.experienceId || null,
    // L'ordre des cases cochees ne compte pas.
    technologyIds: [...v.technologyIds].sort(),
    collaborators: v.collaborators
      .filter((c) => c.firstName && c.lastName)
      .map((c, i) => ({
        firstName: c.firstName,
        lastName: c.lastName,
        email: c.email || undefined,
        linkedinUrl: c.linkedinUrl || undefined,
        sortOrder: i,
      })),
    sortOrder: v.sortOrder,
  };
}

const enDate = (d: string | null | undefined) => (d ? new Date(d).toISOString().split("T")[0] : "");

export default function EditProjectPage() {
  const router = useRouter();
  const { id } = useParams() as { id: string };
  const [techs, setTechs] = useState<TechnologyDto[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [cvSummary, setCvSummary] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [cvSummaryEn, setCvSummaryEn] = useState("");
  // La longueur reglee dans les reglages du CV.
  const limites = useLimitesProjet();
  const limiteResume = limites.resume;
  const [missions, setMissions] = useState("");
  const [missionsEn, setMissionsEn] = useState("");
  const [photo1Path, setPhoto1Path] = useState<string | null>(null);
  const [photo2Path, setPhoto2Path] = useState<string | null>(null);
  const [demoUrl, setDemoUrl] = useState("");
  // Deux adresses DISTINCTES : `demoUrl` est celle de la demonstration
  // (video, bac a sable), `projectUrl` celle du projet lui-meme en ligne.
  const [projectUrl, setProjectUrl] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [technologyIds, setTechnologyIds] = useState<string[]>([]);
  const [experiences, setExperiences] = useState<ExperienceDto[]>([]);
  // Chaine vide : aucune experience, envoyee `null` a l'API.
  const [experienceId, setExperienceId] = useState("");
  const [collaborators, setCollaborators] = useState<CollaboratorRow[]>([]);
  const [sortOrder, setSortOrder] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // Les projets du menu de navigation, et celui vers lequel on veut passer
  // alors que la saisie n'est pas enregistree.
  const [projets, setProjets] = useState<ProjectRawDto[]>([]);
  const [cible, setCible] = useState<string | null>(null);
  // Le corps du projet tel que charge (ou enregistre), pour reperer une
  // modification en cours.
  const reference = useRef<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchEntity<ProjectRawDto>("projects", id),
      fetchEntities<TechnologyDto>("technologies"),
      fetchEntities<ExperienceDto>("experiences"),
    ])
      .then(([project, technologies, listeExperiences]) => {
        const chargee: Saisie = {
          name: project.name,
          description: project.description || "",
          cvSummary: project.cvSummary || "",
          descriptionEn: project.descriptionEn || "",
          cvSummaryEn: project.cvSummaryEn || "",
          missions: project.missions || "",
          missionsEn: project.missionsEn || "",
          photo1Path: project.photo1Path,
          photo2Path: project.photo2Path,
          demoUrl: project.demoUrl || "",
          projectUrl: project.projectUrl || "",
          targetAudience: project.targetAudience || "",
          startDate: enDate(project.startDate),
          endDate: enDate(project.endDate),
          experienceId: project.experienceId ?? "",
          technologyIds: project.technologies?.map((pt) => pt.technologyId) || [],
          collaborators:
            project.collaborators?.map((c) => ({
              firstName: c.firstName,
              lastName: c.lastName,
              email: c.email || "",
              linkedinUrl: c.linkedinUrl || "",
            })) || [],
          sortOrder: project.sortOrder,
        };
        reference.current = JSON.stringify(corpsDe(chargee));
        setExperiences(listeExperiences);
        setExperienceId(chargee.experienceId);
        setName(chargee.name);
        setDescription(chargee.description);
        setCvSummary(chargee.cvSummary);
        setDescriptionEn(chargee.descriptionEn);
        setCvSummaryEn(chargee.cvSummaryEn);
        setMissions(chargee.missions);
        setMissionsEn(chargee.missionsEn);
        setPhoto1Path(chargee.photo1Path);
        setPhoto2Path(chargee.photo2Path);
        setDemoUrl(chargee.demoUrl);
        setProjectUrl(chargee.projectUrl);
        setTargetAudience(chargee.targetAudience);
        setStartDate(chargee.startDate);
        setEndDate(chargee.endDate);
        setSortOrder(chargee.sortOrder);
        setTechnologyIds(chargee.technologyIds);
        setCollaborators(chargee.collaborators);
        setTechs(technologies);
      })
      .catch(() => toast.error("Erreur"))
      .finally(() => setLoading(false));
  }, [id]);

  // La liste du menu : chargee une fois, dans l'ordre d'affichage.
  useEffect(() => {
    fetchEntities<ProjectRawDto>("projects")
      .then((liste) => setProjets([...liste].sort((a, b) => a.sortOrder - b.sortOrder)))
      .catch(() => setProjets([]));
  }, []);

  const saisie: Saisie = {
    name,
    description,
    cvSummary,
    descriptionEn,
    cvSummaryEn,
    missions,
    missionsEn,
    photo1Path,
    photo2Path,
    demoUrl,
    projectUrl,
    targetAudience,
    startDate,
    endDate,
    experienceId,
    technologyIds,
    collaborators,
    sortOrder,
  };
  const corps = corpsDe(saisie);
  const corpsJson = JSON.stringify(corps);
  const modifie = !loading && reference.current !== null && corpsJson !== reference.current;

  // Quitter la page (fermer l'onglet, recharger) avec des modifications non
  // enregistrees demande confirmation au navigateur.
  useEffect(() => {
    if (!modifie) return;
    const avertir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  const nomCible = useMemo(() => projets.find((p) => p.id === cible)?.name ?? "", [projets, cible]);

  /** Enregistre la saisie ; vrai si l'API l'a acceptee. */
  async function enregistrer(): Promise<boolean> {
    if (!name.trim()) {
      toast.error("Le nom du projet est requis");
      return false;
    }
    setSaving(true);
    try {
      await updateEntity("projects", id, corps);
      reference.current = corpsJson;
      toast.success("Mis à jour");
      return true;
    } catch {
      toast.error("Erreur d'enregistrement");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Le menu de gauche attend aussi l'enregistrement.
  useGardeSaisie(modifie, name || "Ce projet", enregistrer);

  /** Passer a un autre projet : aussitot si rien n'est modifie, sinon
   *  apres enregistrement, demande dans une fenetre. */
  function allerVers(autre: string) {
    if (!autre || autre === id) return;
    if (modifie) setCible(autre);
    else router.push(`/projects/${encodeURIComponent(autre)}/edit`);
  }

  async function enregistrerPuisAller() {
    const autre = cible;
    if (!autre) return;
    if (await enregistrer()) {
      setCible(null);
      router.push(`/projects/${encodeURIComponent(autre)}/edit`);
    } else {
      setCible(null);
    }
  }

  function toggleTech(techId: string) {
    setTechnologyIds((prev) =>
      prev.includes(techId) ? prev.filter((t) => t !== techId) : [...prev, techId],
    );
  }

  function updateCollaborator(
    index: number,
    field: keyof CollaboratorRow,
    value: string,
  ) {
    setCollaborators((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: value } : c)),
    );
  }

  function removeCollaborator(index: number) {
    setCollaborators((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (await enregistrer()) router.push("/projects");
  }

  if (loading) return <p>Chargement...</p>;

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold mb-4">Modifier le projet</h1>
      <div className="mb-8">
        <label htmlFor="projet-a-modifier" className="block text-sm font-medium mb-1">
          Projet à modifier
        </label>
        <select
          id="projet-a-modifier"
          value={id}
          disabled={saving || projets.length === 0}
          onChange={(e) => allerVers(e.target.value)}
          className="w-full px-3 py-2 border border-border rounded-md text-sm bg-background"
        >
          {projets.length === 0 && <option value={id}>{name}</option>}
          {projets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {modifie && (
          <p role="status" className="text-xs text-amber-700 dark:text-amber-400 mt-1">
            Modifications non enregistrées : enregistrez-les avant de passer à un autre projet.
          </p>
        )}
      </div>
      <ConfirmDialog
        open={cible !== null}
        title="Modifications non enregistrées"
        message={`« ${name || "Ce projet"} » a des modifications non enregistrées. Enregistrez-les pour passer à « ${nomCible} ».`}
        confirmLabel={saving ? "Enregistrement…" : "Enregistrer et continuer"}
        onConfirm={enregistrerPuisAller}
        onCancel={() => setCible(null)}
      />
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium mb-1">Nom</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
        </div>
        <div>
          <label htmlFor="projet-resume-cv" className="block text-sm font-medium mb-1">Description pour le CV</label>
          <textarea
            id="projet-resume-cv"
            value={cvSummary}
            onChange={(e) => setCvSummary(e.target.value)}
            rows={2}
            maxLength={limiteResume}
            placeholder="Ex : Digitalisation des institutions de microfinance"
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Une phrase courte, reprise telle quelle dans le CV. Vide : le CV prend le début de la description.{" "}
            <span className={`tabular-nums ${cvSummary.trim().length > limiteResume ? "text-destructive font-medium" : ""}`}>
              {cvSummary.length}/{limiteResume}
            </span>
          </p>
        </div>
        <div>
          <label htmlFor="projet-description-en" className="block text-sm font-medium mb-1">Description (anglais)</label>
          <textarea
            id="projet-description-en"
            value={descriptionEn}
            onChange={(e) => setDescriptionEn(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
        </div>
        <div>
          <label htmlFor="projet-resume-cv-en" className="block text-sm font-medium mb-1">Description pour le CV (anglais)</label>
          <textarea
            id="projet-resume-cv-en"
            value={cvSummaryEn}
            onChange={(e) => setCvSummaryEn(e.target.value)}
            rows={2}
            maxLength={limiteResume}
            placeholder="Ex : Digitalisation of microfinance institutions"
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Pour le CV en anglais. Vides : les textes français sont repris.{" "}
            <span className={`tabular-nums ${cvSummaryEn.trim().length > limiteResume ? "text-destructive font-medium" : ""}`}>
              {cvSummaryEn.length}/{limiteResume}
            </span>
          </p>
        </div>
        <ChampsMissions
          missions={missions}
          missionsEn={missionsEn}
          onMissions={setMissions}
          onMissionsEn={setMissionsEn}
          limite={limites.missions}
        />
        <div className="grid grid-cols-2 gap-4">
          <ImageUpload
            currentPath={photo1Path}
            category="projects"
            onUpload={setPhoto1Path}
            label="Photo 1"
          />
          <ImageUpload
            currentPath={photo2Path}
            category="projects"
            onUpload={setPhoto2Path}
            label="Photo 2"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            Adresse du projet en ligne
          </label>
          <input
            type="url"
            value={projectUrl}
            onChange={(e) => setProjectUrl(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Le projet lui-même, son site en ligne (ex : https://mon-projet.fr)
          </p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            Adresse de la démonstration
          </label>
          <input
            type="url"
            value={demoUrl}
            onChange={(e) => setDemoUrl(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Une vidéo, un bac à sable, une maquette jouable : pas le projet
            lui-même
          </p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            Public concerné
          </label>
          <input
            type="text"
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Séparé par des virgules (ex: Agriculteurs, ONG, Étudiants)
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              Date de début
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-md text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Date de fin
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-md text-sm"
            />
          </div>
        </div>
        <div>
          <label htmlFor="projet-experience" className="block text-sm font-medium mb-1">
            Expérience professionnelle
          </label>
          <select
            id="projet-experience"
            value={experienceId}
            onChange={(e) => setExperienceId(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-md text-sm bg-background"
          >
            <option value="">Aucune (projet personnel)</option>
            {experiences.map((x) => (
              <option key={x.id} value={x.id}>
                {x.role} · {x.company}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground mt-1">
            Le projet paraîtra aussi sous cette expérience, dans la section Expériences
          </p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Technologies</label>
          <div className="flex flex-wrap gap-2">
            {techs.map((t) => (
              <label
                key={t.id}
                className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-md border border-border cursor-pointer hover:bg-accent has-[:checked]:bg-primary has-[:checked]:text-primary-foreground"
              >
                <input
                  type="checkbox"
                  checked={technologyIds.includes(t.id)}
                  onChange={() => toggleTech(t.id)}
                  className="sr-only"
                />
                {t.label}
              </label>
            ))}
          </div>
        </div>

        {/* Collaborators */}
        <div>
          <label className="block text-sm font-medium mb-2">
            Collaborateurs
          </label>
          <div className="space-y-3">
            {collaborators.map((c, i) => (
              <div
                key={i}
                className="border border-border rounded-md p-3 space-y-2"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Prénom"
                    value={c.firstName}
                    onChange={(e) =>
                      updateCollaborator(i, "firstName", e.target.value)
                    }
                    className="px-3 py-1.5 border border-border rounded-md text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Nom"
                    value={c.lastName}
                    onChange={(e) =>
                      updateCollaborator(i, "lastName", e.target.value)
                    }
                    className="px-3 py-1.5 border border-border rounded-md text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="email"
                    placeholder="Email (optionnel)"
                    value={c.email}
                    onChange={(e) =>
                      updateCollaborator(i, "email", e.target.value)
                    }
                    className="px-3 py-1.5 border border-border rounded-md text-sm"
                  />
                  <input
                    type="url"
                    placeholder="LinkedIn (optionnel)"
                    value={c.linkedinUrl}
                    onChange={(e) =>
                      updateCollaborator(i, "linkedinUrl", e.target.value)
                    }
                    className="px-3 py-1.5 border border-border rounded-md text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeCollaborator(i)}
                  className="text-xs text-destructive hover:underline"
                >
                  Retirer
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setCollaborators((prev) => [...prev, emptyCollaborator()])
            }
            className="mt-2 text-sm px-3 py-1.5 rounded border border-border hover:bg-accent"
          >
            + Ajouter un collaborateur
          </button>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Ordre</label>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            min={0}
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? "Sauvegarde..." : "Sauvegarder"}
        </button>
      </form>
    </div>
  );
}
