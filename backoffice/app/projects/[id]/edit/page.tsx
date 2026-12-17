"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { fetchEntity, updateEntity, fetchEntities } from "@/lib/api";
import { ChampsMissions } from "@/components/champs-missions";
import { ImageUpload } from "@/components/image-upload";
import { toast } from "sonner";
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

export default function EditProjectPage() {
  const router = useRouter();
  const { id } = useParams() as { id: string };
  const [techs, setTechs] = useState<TechnologyDto[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [cvSummary, setCvSummary] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [cvSummaryEn, setCvSummaryEn] = useState("");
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

  useEffect(() => {
    Promise.all([
      fetchEntity<ProjectRawDto>("projects", id),
      fetchEntities<TechnologyDto>("technologies"),
      fetchEntities<ExperienceDto>("experiences"),
    ])
      .then(([project, technologies, listeExperiences]) => {
        setExperiences(listeExperiences);
        setExperienceId(project.experienceId ?? "");
        setName(project.name);
        setDescription(project.description || "");
        setCvSummary(project.cvSummary || "");
        setDescriptionEn(project.descriptionEn || "");
        setCvSummaryEn(project.cvSummaryEn || "");
        setMissions(project.missions || "");
        setMissionsEn(project.missionsEn || "");
        setPhoto1Path(project.photo1Path);
        setPhoto2Path(project.photo2Path);
        setDemoUrl(project.demoUrl || "");
        setProjectUrl(project.projectUrl || "");
        setTargetAudience(project.targetAudience || "");
        setStartDate(
          project.startDate
            ? new Date(project.startDate).toISOString().split("T")[0]
            : "",
        );
        setEndDate(
          project.endDate
            ? new Date(project.endDate).toISOString().split("T")[0]
            : "",
        );
        setSortOrder(project.sortOrder);
        setTechnologyIds(
          project.technologies?.map((pt) => pt.technologyId) || [],
        );
        setCollaborators(
          project.collaborators?.map((c) => ({
            firstName: c.firstName,
            lastName: c.lastName,
            email: c.email || "",
            linkedinUrl: c.linkedinUrl || "",
          })) || [],
        );
        setTechs(technologies);
      })
      .catch(() => toast.error("Erreur"))
      .finally(() => setLoading(false));
  }, [id]);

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
    setSaving(true);
    try {
      const collabs = collaborators
        .filter((c) => c.firstName && c.lastName)
        .map((c, i) => ({
          firstName: c.firstName,
          lastName: c.lastName,
          email: c.email || undefined,
          linkedinUrl: c.linkedinUrl || undefined,
          sortOrder: i,
        }));
      await updateEntity("projects", id, {
        name,
        description: description || null,
        cvSummary: cvSummary.trim() || null,
        descriptionEn: descriptionEn.trim() || null,
        cvSummaryEn: cvSummaryEn.trim() || null,
        missions: missions.trim() || null,
        missionsEn: missionsEn.trim() || null,
        photo1Path,
        photo2Path,
        demoUrl: demoUrl || null,
        projectUrl: projectUrl || null,
        targetAudience: targetAudience || null,
        startDate: startDate || null,
        endDate: endDate || null,
        experienceId: experienceId || null,
        technologyIds,
        collaborators: collabs,
        sortOrder,
      });
      toast.success("Mis à jour");
      router.push("/projects");
    } catch {
      toast.error("Erreur");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>Chargement...</p>;

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold mb-8">Modifier le projet</h1>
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
            maxLength={300}
            placeholder="Ex : Digitalisation des institutions de microfinance"
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Une phrase courte, reprise telle quelle dans le CV. Vide : le CV prend le début de la description.{" "}
            <span className="tabular-nums">{cvSummary.length}/300</span>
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
            maxLength={300}
            placeholder="Ex : Digitalisation of microfinance institutions"
            className="w-full px-3 py-2 border border-border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Pour le CV en anglais. Vides : les textes français sont repris.{" "}
            <span className="tabular-nums">{cvSummaryEn.length}/300</span>
          </p>
        </div>
        <ChampsMissions
          missions={missions}
          missionsEn={missionsEn}
          onMissions={setMissions}
          onMissionsEn={setMissionsEn}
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
