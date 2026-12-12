import { Copy, ExternalLink, Check } from "lucide-react";
import { useState } from "react";
import type { ExtractedLink } from "../types/chat";
import { CARD, ICON_BUTTON, PRIMARY_BUTTON, SECONDARY_BUTTON } from "./classes";

interface LinkListProps {
  links: ExtractedLink[];
  onCopyLink: (link: ExtractedLink) => void;
  /** When >1 source files merged, show sourceFile in metadata. */
  showSourceFile: boolean;
}

/** Extract domain from URL for bold display. */
function getDomain(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    return hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * 2-second scannable link rows:
 * - Top line: bold domain + quiet inline metadata (tracker count in Burnt Amber)
 * - Second line: clean URL (truncate/overflow-wrap) + note if present
 * - Right actions: Copy (switches to "Copied!" for 1.5s) and Open buttons
 * - Desktop: labeled buttons; Mobile (< 640px): compact icon buttons
 */
export default function LinkList({ links, onCopyLink, showSourceFile }: LinkListProps) {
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
            <span key="trackers" className="text-accent">
              · {link.trackersStripped} tracker{link.trackersStripped === 1 ? "" : "s"} cleaned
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
            {/* Top line: bold domain + quiet metadata */}
            <div className="flex flex-wrap items-start gap-2">
              <span className="font-semibold text-ink shrink-0">{domain}</span>
              <span className="text-xs flex-1 min-w-0 break-words">{metaParts}</span>
              {/* Right actions */}
              <div className="flex shrink-0 items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => handleCopy(link)}
                  aria-label={isCopied ? "Copied!" : `Copy ${link.url}`}
                  title={isCopied ? "Copied!" : "Copy link"}
                  className={`${PRIMARY_BUTTON} px-3 py-1.5 text-xs gap-1.5 hidden sm:inline-flex`}
                >
                  {isCopied ? (
                    <Check aria-hidden="true" className="h-3.5 w-3.5 text-canvas" />
                  ) : (
                    <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  {isCopied ? "Copied!" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(link)}
                  aria-label={isCopied ? "Copied!" : `Copy ${link.url}`}
                  title={isCopied ? "Copied!" : "Copy link"}
                  className={`${ICON_BUTTON} p-1.5 sm:hidden`}
                >
                  {isCopied ? (
                    <Check aria-hidden="true" className="h-3.5 w-3.5 text-accent" />
                  ) : (
                    <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                </button>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={`Open ${link.url}`}
                  title="Open link"
                  className={`${ICON_BUTTON} p-1.5 sm:hidden`}
                >
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                </a>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={`Open ${link.url}`}
                  title="Open link"
                  className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs gap-1.5 hidden sm:inline-flex`}
                >
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  Open
                </a>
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