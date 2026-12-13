import { Copy, ExternalLink, Check, X, Eye } from "lucide-react";
import { useState } from "react";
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
 * 2-second scannable link rows:
 * - Top line: bold domain + quiet inline metadata (tracker count in Burnt Amber)
 * - Second line: clean URL (truncate/overflow-wrap) + note if present
 * - Right actions: Copy (switches to "Copied!" for 1.5s), Open, and a quiet Hide ×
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

        // Build metadata parts for inline display
        const metaParts: React.ReactNode[] = [];
        metaParts.push(<span key="category" className="text-muted">{link.category}</span>);
        if (showSourceFile && link.sourceFile) {
          metaParts.push(<span key="source" className="text-muted"> · {link.sourceFile}</span>);
        }
        if (link.trackersStripped > 0) {
          metaParts.push(
            <span key="trackers" className="flex items-center gap-1">
              <TrackerBadge count={link.trackersStripped} removedTrackers={link.removedTrackers} />
            </span>
          );
        }
        if (link.duplicate) {
          metaParts.push(<span key="duplicate" className="text-muted"> · duplicate</span>);
        }
        if (link.sender) {
          metaParts.push(<span key="sender" className="text-muted"> · {link.sender}</span>);
        }
        if (link.timestamp) {
          metaParts.push(<span key="timestamp" className="text-muted"> · {link.timestamp}</span>);
        }

        return (
          <div
            key={key}
            className={`flex flex-col gap-2 px-4 py-3 ${index > 0 ? "border-t border-hairline" : ""}`}
          >
            {/* Top line: offline platform glyph + bold domain + quiet metadata */}
            <div className="flex flex-wrap items-start gap-2">
              <span className="inline-flex items-center gap-2 shrink-0">
                <PlatformIcon category={link.category} />
                <span className="font-semibold text-ink">{domain}</span>
              </span>
              <span className="text-xs flex-1 min-w-0 break-words">{metaParts}</span>
              {/* Right actions */}
              <div className="flex shrink-0 items-center gap-1.5 ml-auto">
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
                  title="Hide from export"
                  className={`${ICON_BUTTON} h-8 w-8 shrink-0`}
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Second line: clean URL + note */}
            <div className="flex flex-col gap-1 pl-0">
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="min-w-0 break-all font-mono text-sm text-url hover:text-accent focus-visible:outline-2 focus-visible:outline-accent overflow-wrap-anywhere"
              >
                {link.url}
              </a>
              {link.note && (
                <p className="break-words text-xs text-muted">“{link.note}”</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}