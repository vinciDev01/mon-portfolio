"use client";

import { useState } from "react";
import { getFileUrl, importerImageUrl, uploadFile } from "@/lib/api";
import { toast } from "sonner";
import { ZoneDepot } from "@/components/zone-depot";

interface ImageUploadProps {
  currentPath: string | null;
  category: string;
  /** Le chemin de la nouvelle image, ou `null` quand l'image est retiree. */
  onUpload: (path: string | null) => void;
  label?: string;
}

export function ImageUpload({ currentPath, category, onUpload, label = "Image" }: ImageUploadProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  // L'URL collee n'est jamais chargee par ce navigateur : le serveur la
  // telecharge (« Importer ») et seul le fichier stocke est montre. Ainsi le
  // site tiers ne voit ni l'administrateur ni, plus tard, les visiteurs.
  const [urlValue, setUrlValue] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const displayUrl = preview || getFileUrl(currentPath);
  const occupe = uploading || importing;

  async function handleFile(file: File) {
    setUrlError(null);
    setPreview(URL.createObjectURL(file));
    setUploading(true);

    try {
      const path = await uploadFile(file, category);
      onUpload(path);
      setUrlValue("");
      toast.success("Image téléversée");
    } catch {
      toast.error("Erreur lors de l'upload");
      setPreview(null);
    } finally {
      setUploading(false);
    }
  }

  async function importer() {
    const url = urlValue.trim();
    if (!url) return;
    if (!url.startsWith("https://")) {
      setUrlError("L'URL doit commencer par https://");
      return;
    }
    setUrlError(null);
    setImporting(true);
    try {
      const path = await importerImageUrl(url, category);
      setPreview(null);
      onUpload(path);
      setUrlValue("");
      toast.success("Image importée et optimisée");
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : "Import impossible");
    } finally {
      setImporting(false);
    }
  }

  /** Retire l'image : le champ redevient vide, l'enregistrement du
   *  formulaire efface le chemin. Le fichier lui-meme reste sur le serveur. */
  function retirer() {
    setPreview(null);
    setUrlValue("");
    setUrlError(null);
    onUpload(null);
  }

  return (
    // Un seul parametre pour la recherche des pages, fichier et URL compris.
    <div data-param="">
      <ZoneDepot
        label={label}
        accept="image/*"
        envoi={occupe}
        onFichier={(f) => void handleFile(f)}
        refus="Seules les images sont acceptées"
        rempli={Boolean(displayUrl)}
        apercu={
          displayUrl ? (
            <img
              src={displayUrl}
              alt=""
              className="h-20 w-20 shrink-0 rounded-md border border-border object-contain bg-muted/40"
            />
          ) : undefined
        }
        titre={displayUrl ? "Image en place" : "Glissez une image ici ou cliquez pour choisir"}
        detail={displayUrl ? "Cliquez ou glissez une autre image pour la remplacer" : "Elle sera optimisée et convertie en WebP"}
      />

      {/* Ou une URL, importee par le serveur. Pas de <form> : le composant
          vit souvent dans le formulaire de la page. */}
      <div className="mt-2">
        <div className="flex gap-2">
          <input
            type="url"
            value={urlValue}
            onChange={(e) => {
              setUrlValue(e.target.value);
              setUrlError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void importer();
              }
            }}
            disabled={occupe}
            aria-invalid={urlError ? true : undefined}
            placeholder="Ou coller l'URL d'une image (https://...)"
            className={`flex-1 min-w-0 px-3 py-1.5 border rounded-md text-sm ${urlError ? "border-red-400" : "border-border"}`}
          />
          <button
            type="button"
            onClick={() => void importer()}
            disabled={occupe || !urlValue.trim()}
            className="shrink-0 px-3 py-1.5 rounded-md border border-border text-sm hover:bg-accent disabled:opacity-50"
          >
            {importing ? "Import…" : "Importer"}
          </button>
        </div>
        {urlError ? (
          <p role="alert" className="text-xs text-red-500 mt-0.5">
            {urlError}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground mt-0.5">
            Le serveur télécharge l&apos;image une fois et la garde : l&apos;adresse d&apos;origine n&apos;est pas conservée.
          </p>
        )}
      </div>

      {(currentPath || preview) && !occupe && (
        <button
          type="button"
          onClick={retirer}
          className="mt-2 text-xs text-destructive underline underline-offset-2 hover:text-destructive/80"
        >
          Retirer l&apos;image
        </button>
      )}
    </div>
  );
}
