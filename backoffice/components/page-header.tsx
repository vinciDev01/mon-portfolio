import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Setting07Icon } from "@hugeicons/core-free-icons";

interface PageHeaderProps {
  title: string;
  addHref?: string;
  addLabel?: string;
  /** Un lien secondaire vers le parametrage de la page. */
  reglagesHref?: string;
  reglagesLabel?: string;
}

export function PageHeader({
  title,
  addHref,
  addLabel = "Ajouter",
  reglagesHref,
  reglagesLabel = "Paramétrage",
}: PageHeaderProps) {
  return (
    <div className="flex items-center justify-between mb-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex items-center gap-2">
        {reglagesHref && (
          <Link
            href={reglagesHref}
            className="flex items-center gap-2 px-4 py-2 text-sm rounded-md border border-border hover:bg-accent"
          >
            <HugeiconsIcon icon={Setting07Icon} size={16} strokeWidth={1.8} aria-hidden="true" />
            {reglagesLabel}
          </Link>
        )}
        {addHref && (
          <Link
            href={addHref}
            className="px-4 py-2 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {addLabel}
          </Link>
        )}
      </div>
    </div>
  );
}
