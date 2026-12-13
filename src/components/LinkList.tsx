import { Copy, ExternalLink, Check, X, Eye } from "lucide-react";
import { Fragment, useState } from "react";
import type { ExtractedLink } from "../types/chat";
import { getDomain } from "../core/cleaner/urlCleaner";
import PlatformIcon from "./PlatformIcon";
import { CARD, PRIMARY_BUTTON, SECONDARY_BUTTON, ICON_BUTTON } from "./classes";

interface LinkListProps {
  links: ExtractedLink[];
  onCopyLink: (link: ExtractedLink) => void;
  onHideLink: (link: ExtractedLink) => void;
  /** When >1 source files merged, show sourceFile in metadata. */
  showSourceFile: boolean;
}

interface TrackerBadgeProps {
  count: number;
  removedTrackers: string[];
}

function TrackerBadge({ count, removedTrackers }: TrackerBadgeProps) {
  const [expanded, setExpanded] = useState(false);
  const shortText = count === 1 ? "1 cleaned" : `${count} cleaned`;
  const longText = count === 1 ? "1 tracker removed" : `${count} trackers removed`;

  return (
    <span className="relative inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-label={expanded ? "Hide removed trackers" : "Show removed trackers"}
        className="inline-flex items-center gap-1 font-mono text-[10px] text-accent hover:text-accent/70 focus-visible:outline-2 focus-visible:outline-accent rounded px-1.5 py-0.5 transition-colors"
      >
        <Eye aria-hidden="true" className="h-3 w-3 shrink-0" />
        <span className="hidden sm:inline">{longText}</span>
        <span className="sm:hidden">{shortText}</span>
      </button>
      {expanded && (
        <div className="absolute bottom-full left-0 mb-1 px-2 py-1.5 bg-ink text-canvas text-[10px] font-mono rounded shadow-md z-10 max-w-[calc(100vw-3rem)] whitespace-normal break-words">
          Removed: {removedTrackers.join(", ")}
        </div>
      )}
    </span>
  );
}

/**
 * 2-second scannable link rows, stacked in full-width rows so metadata never
 * squeezes between the domain and the action buttons on narrow screens:
 * - Row 1: platform glyph + bold domain (truncated) | Copy / Open / Hide ×
 * - Row 2: full-width metadata (category, trackers, sender, date, source file)
 * - Row 3: clean monospace URL (break-all)
 * - Row 4: note snippet, when present
 * - Desktop: labeled buttons; Mobile (< 640px): compact icon buttons (text hidden via hidden sm:inline)
 */
export default function LinkList({ links, onCopyLink, onHideLink, showSourceFile }: LinkListProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (link: ExtractedLink) => {
    onCopyLink(link);
    const key = `${link.canonicalKey}-${link.url}`;
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className={CARD}>
      {links.map((link, index) => {
        const key = `${link.canonicalKey}-${index}`;
        const isCopied = copiedKey === key;
        const domain = getDomain(link.url);

        // Build metadata items (no leading separators — separators are
        // rendered between items below so rows never start with an orphan dot).
        const metaItems: React.ReactNode[] = [];
        metaItems.push(<span key="category">{link.category}</span>);
        if (link.trackersStripped > 0) {
          metaItems.push(
            <TrackerBadge key="trackers" count={link.trackersStripped} removedTrackers={link.removedTrackers} />
          );
        }
        if (link.duplicate) {
          metaItems.push(<span key="duplicate">duplicate</span>);
        }
        if (link.sender) {
          metaItems.push(<span key="sender" className="break-words">{link.sender}</span>);
        }
        if (link.timestamp) {
          metaItems.push(<span key="timestamp">{link.timestamp}</span>);
        }
        if (showSourceFile && link.sourceFile) {
          metaItems.push(<span key="source" className="break-all">{link.sourceFile}</span>);
        }

        return (
          <div
            key={key}
            className={`flex flex-col px-4 py-3 ${index > 0 ? "border-t border-hairline" : ""}`}
          >
            {/* Row 1: platform glyph + bold domain | actions */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-2">
                <PlatformIcon category={link.category} />
                <span className="min-w-0 truncate font-semibold text-ink">{domain}</span>
              </span>
              {/* Right actions */}
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopy(link)}
                  aria-label={isCopied ? "Copied!" : `Copy ${link.url}`}
                  title={isCopied ? "Copied!" : "Copy link"}
                  className={`${PRIMARY_BUTTON} px-3 py-1.5 text-xs gap-1.5`}
                >
                  {isCopied ? (
                    <Check aria-hidden="true" className="h-3.5 w-3.5 text-canvas" />
                  ) : (
                    <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">{isCopied ? "Copied!" : "Copy"}</span>
                </button>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={`Open ${link.url}`}
                  title="Open link"
                  className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs gap-1.5`}
                >
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Open</span>
                </a>
                <button
                  type="button"
                  onClick={() => onHideLink(link)}
                  aria-label="Hide link from export"
                  title="Hide link"
                  className={`${ICON_BUTTON} h-8 w-8 shrink-0`}
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2: full-width metadata (never squeezed beside Row 1) */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted mt-1">
              {metaItems.map((item, itemIndex) => (
                <Fragment key={itemIndex}>
                  {itemIndex > 0 && (
                    <span aria-hidden="true">·</span>
                  )}
                  {item}
                </Fragment>
              ))}
            </div>

            {/* Row 3: clean URL */}
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-2 min-w-0 break-all font-mono text-sm text-url hover:text-accent focus-visible:outline-2 focus-visible:outline-accent overflow-wrap-anywhere"
            >
              {link.url}
            </a>

            {/* Row 4: note snippet */}
            {link.note && (
              <p className="mt-1 break-words text-xs text-muted">“{link.note}”</p>
            )}
          </div>
        );
      })}
    </div>
  );
}