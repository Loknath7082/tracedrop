import { useMemo, useState } from "react";
import { Download, FileDown, Link2, Plus, Search, X } from "lucide-react";
import type { ExtractedLink, LinkCategory, ParseResult } from "../types/chat";
import { exportBookmarks } from "../core/exporters/exportBookmarks";
import { exportCsv } from "../core/exporters/exportCsv";
import { copyText } from "../core/clipboard";
import { downloadTextFile } from "../core/download";
import CategoryPills from "./CategoryPills";
import LinkList from "./LinkList";
import StatCards from "./StatCards";
import { CARD, FOCUS_RING, PRIMARY_BUTTON, SECONDARY_BUTTON } from "./classes";

const PAGE_SIZE = 50;

interface AfterDropViewProps {
  result: ParseResult;
  onAddFiles: (files: File[]) => void;
  onToast: (message: string) => void;
}

export default function AfterDropView({ result, onAddFiles, onToast }: AfterDropViewProps) {
  const [query, setQuery] = useState("");
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [category, setCategory] = useState<LinkCategory | "All">("All");
  const [fileInputRef, setFileInputRef] = useState<HTMLInputElement | null>(null);
  // Pagination is keyed to the active filter set, so changing filters resets
  // to the first page without an effect-driven setState.
  const filterKey = `${query}\u0000${category}\u0000${includeDuplicates}`;
  const [paging, setPaging] = useState({ key: filterKey, count: PAGE_SIZE });
  const visibleCount = paging.key === filterKey ? paging.count : PAGE_SIZE;

  const baseLinks = useMemo(
    () => (includeDuplicates ? result.links : result.links.filter((l) => !l.duplicate)),
    [result.links, includeDuplicates],
  );

  const counts = useMemo(() => {
    const map = new Map<LinkCategory, number>();
    for (const link of baseLinks) {
      map.set(link.category, (map.get(link.category) ?? 0) + 1);
    }
    return map;
  }, [baseLinks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseLinks.filter((link) => {
      if (category !== "All" && link.category !== category) return false;
      if (q === "") return true;
      return (
        link.url.toLowerCase().includes(q) ||
        link.note.toLowerCase().includes(q) ||
        link.sender.toLowerCase().includes(q) ||
        link.category.toLowerCase().includes(q)
      );
    });
  }, [baseLinks, category, query]);

  const visible = filtered.slice(0, visibleCount);
  const remaining = filtered.length - visible.length;
  const hasActiveFilters = query.trim() !== "" || category !== "All";
  const showSourceFile = result.sourceFiles.length > 1;

  const handleExportCsv = () => {
    downloadTextFile("tracedrop-links.csv", exportCsv(filtered), "text/csv;charset=utf-8");
    onToast(`Exported CSV · ${filtered.length} links`);
  };

  const handleExportBookmarks = () => {
    downloadTextFile(
      "tracedrop-bookmarks.html",
      exportBookmarks(filtered),
      "text/html;charset=utf-8",
    );
    onToast(`Exported bookmarks .html · ${filtered.length} links`);
  };

  const handleCopyAll = async () => {
    const ok = await copyText(filtered.map((l) => l.url).join("\n"));
    onToast(ok ? `Copied ${filtered.length} links` : "Copy failed — clipboard blocked");
  };

  const handleCopyLink = async (link: ExtractedLink) => {
    const ok = await copyText(link.url);
    onToast(ok ? "Link copied" : "Copy failed — clipboard blocked");
  };

  const clearFilters = () => {
    setQuery("");
    setCategory("All");
  };

  const openAddFilesPicker = () => {
    fileInputRef?.click();
  };

  const handleAddFilesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length > 0) {
      onAddFiles(files);
    }
    if (event.target) event.target.value = "";
  };

  // Build merged source display
  const sourceDisplay = useMemo(() => {
    if (result.sourceFiles.length === 1) {
      return result.sourceFiles[0];
    }
    return `${result.sourceFiles.length} chats merged`;
  }, [result.sourceFiles]);

  const sourceFilenames = useMemo(() => {
    if (result.sourceFiles.length <= 1) return null;
    return result.sourceFiles.join(", ");
  }, [result.sourceFiles]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink">{sourceDisplay}</p>
          {sourceFilenames && (
            <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-muted">{sourceFilenames}</p>
          )}
          {!sourceFilenames && (
            <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-muted">
              Processed locally · zero network requests
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddFilesPicker}
            className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs gap-1.5 flex items-center`}
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            Add Another Chat
          </button>
          <input
            ref={setFileInputRef}
            type="file"
            accept=".txt,.zip"
            multiple
            className="hidden"
            aria-label="Choose one or more .txt or .zip WhatsApp exports to merge"
            onChange={handleAddFilesChange}
          />
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs`}
          >
            <Download aria-hidden="true" className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportBookmarks}
            disabled={filtered.length === 0}
            className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs`}
          >
            <FileDown aria-hidden="true" className="h-3.5 w-3.5" />
            Bookmarks .html
          </button>
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={filtered.length === 0}
            className={`${PRIMARY_BUTTON} px-3 py-1.5 text-xs`}
          >
            <Link2 aria-hidden="true" className="h-3.5 w-3.5" />
            Copy All
          </button>
        </div>
      </div>

      <div className="mt-5">
        <StatCards stats={result.stats} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search links, notes, senders…"
            aria-label="Search links"
            className={`w-full border border-hairline bg-card py-2 pl-9 pr-8 text-sm text-ink placeholder:text-muted ${FOCUS_RING}`}
          />
          {query !== "" && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={includeDuplicates}
            aria-label="Include duplicates"
            onClick={() => setIncludeDuplicates((v) => !v)}
            className={`relative h-6 w-10 shrink-0 border focus-visible:outline-2 focus-visible:outline-accent ${
              includeDuplicates ? "border-ink bg-ink" : "border-strong bg-card"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute left-[3px] top-[3px] h-4 w-4 rounded-full transition-transform ${
                includeDuplicates ? "translate-x-4 bg-canvas" : "translate-x-0 bg-muted"
              }`}
            />
          </button>
          <span className="text-sm text-secondary">Include Duplicates</span>
        </div>
      </div>

      <div className="mt-4">
        <CategoryPills counts={counts} total={baseLinks.length} active={category} onSelect={setCategory} />
      </div>

      <div className="mt-4">
        {filtered.length === 0 ? (
          <div className={`${CARD} px-4 py-10 text-center`}>
            <p className="text-sm text-secondary">No links match your current filters.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className={`${SECONDARY_BUTTON} mt-3 px-3 py-1.5 text-xs`}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <LinkList links={visible} onCopyLink={handleCopyLink} showSourceFile={showSourceFile} />
            {remaining > 0 && (
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setPaging({ key: filterKey, count: visibleCount + PAGE_SIZE })}
                  className={SECONDARY_BUTTON}
                >
                  Load More ({remaining} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}