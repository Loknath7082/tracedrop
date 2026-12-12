import { Copy, ExternalLink } from "lucide-react";
import type { ExtractedLink } from "../types/chat";
import { CARD, ICON_BUTTON } from "./classes";

interface LinkListProps {
  links: ExtractedLink[];
  onCopyLink: (link: ExtractedLink) => void;
  /** When >1 source files merged, show sourceFile in metadata. */
  showSourceFile: boolean;
}

/** Quiet muted inline metadata — no colored row badges. */
function metaParts(link: ExtractedLink, showSourceFile: boolean): string[] {
  const parts: string[] = [link.category];
  if (showSourceFile && link.sourceFile) {
    parts.push(link.sourceFile);
  }
  if (link.trackersStripped > 0) {
    parts.push(`${link.trackersStripped} tracker${link.trackersStripped === 1 ? "" : "s"} stripped`);
  }
  if (link.duplicate) parts.push("duplicate");
  if (link.sender) parts.push(link.sender);
  if (link.timestamp) parts.push(link.timestamp);
  return parts;
}

/**
 * Flat hairline rows inside one bevel card. URLs are ink/charcoal mono
 * (Burnt Amber on hover), Copy/Open are always visible — no hover-only controls.
 */
export default function LinkList({ links, onCopyLink, showSourceFile }: LinkListProps) {
  return (
    <div className={CARD}>
      {links.map((link, index) => (
        <div
          key={`${link.canonicalKey}-${index}`}
          className={`flex flex-col gap-1.5 px-4 py-3 ${index > 0 ? "border-t border-hairline" : ""}`}
        >
          <div className="flex items-start gap-2">
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="min-w-0 flex-1 break-all font-mono text-sm text-url hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
            >
              {link.url}
            </a>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onCopyLink(link)}
                aria-label={`Copy ${link.url}`}
                title="Copy link"
                className={`${ICON_BUTTON} p-1.5`}
              >
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                aria-label={`Open ${link.url}`}
                title="Open link"
                className={`${ICON_BUTTON} p-1.5`}
              >
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
          <p className="break-words text-xs text-muted">{metaParts(link, showSourceFile).join(" · ")}</p>
          {link.note && <p className="break-words text-xs text-muted">“{link.note}”</p>}
        </div>
      ))}
    </div>
  );
}