import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Download, Link2, Plus, Search, X, ArrowUpDown } from "lucide-react";
import type { ExtractedLink, LinkCategory, ParseResult } from "../types/chat";
import { matchesDateRange, type DateRangeOption } from "../core/dateFilter";
import { exportBookmarks } from "../core/exporters/exportBookmarks";
import { exportCsv } from "../core/exporters/exportCsv";
import { exportHtmlPage } from "../core/exporters/exportHtmlPage";
import { exportMarkdown } from "../core/exporters/exportMarkdown";
import { exportText } from "../core/exporters/exportText";
import { SAMPLE_CHAT_NAME } from "../core/sampleChat";
import { copyText } from "../core/clipboard";
import { downloadTextFile } from "../core/download";
import CategoryPills from "./CategoryPills";
import LinkList from "./LinkList";
import StatCards from "./StatCards";
import type { ToastAction } from "./Toast";
import { CARD, PRIMARY_BUTTON, SECONDARY_BUTTON, INPUT_BASE, SEGMENTED_TAB_ACTIVE, SEGMENTED_TAB_INACTIVE } from "./classes";

const PAGE_SIZE = 50;

/** Immutable empty set used when a new result has not had any links hidden yet. */
const EMPTY_HIDDEN: ReadonlySet<string> = new Set<string>();

const DATE_RANGE_OPTIONS: ReadonlyArray<{ value: DateRangeOption; label: string }> = [
  { value: "all", label: "Date: All Time" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "6m", label: "Last 6 Months" },
  { value: "year", label: "This Year" },
  { value: "custom", label: "Custom Range…" },
];

type SortOrder = "newest" | "oldest";

interface AfterDropViewProps {
  result: ParseResult;
  onAddFiles: (files: File[]) => void;
  onToast: (message: string, action?: ToastAction) => void;
}

export default function AfterDropView({ result, onAddFiles, onToast }: AfterDropViewProps) {
  const [query, setQuery] = useState("");
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [category, setCategory] = useState<LinkCategory | "All">("All");
  const [sender, setSender] = useState<string>("All");
  const [dateRange, setDateRange] = useState<DateRangeOption>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [tag, setTag] = useState<string>("All");
  const [fileInputRef, setFileInputRef] = useState<HTMLInputElement | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement>(null);
  const downloadButtonRef = useRef<HTMLButtonElement>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  // Hiding is scoped to the result object it was recorded against, so a newly
  // loaded/merged result starts with an empty hidden set without an effect.
  const [hiddenState, setHiddenState] = useState<{ result: ParseResult; ids: ReadonlySet<string> }>(() => ({
    result,
    ids: EMPTY_HIDDEN,
  }));
  const hiddenIds = hiddenState.result === result ? hiddenState.ids : EMPTY_HIDDEN;
  // Pagination is keyed to the active filter set, so changing filters resets
  // to the first page without an effect-driven setState.
  const filterKey = `${query}\u0000${category}\u0000${includeDuplicates}\u0000${sortOrder}\u0000${sender}\u0000${dateRange}\u0000${customStart}\u0000${customEnd}\u0000${tag}\u0000${[...hiddenIds].sort().join("\u0001")}`;
  const [paging, setPaging] = useState({ key: filterKey, count: PAGE_SIZE });
  const visibleCount = paging.key === filterKey ? paging.count : PAGE_SIZE;

  // Close the Download menu on outside click or Escape (returning focus to
  // the Download button) while it is open.
  useEffect(() => {
    if (!downloadOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(event.target as Node)) {
        setDownloadOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDownloadOpen(false);
        downloadButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [downloadOpen]);

  // Hide "Add Chat" when viewing the built-in Sample Chat so users cannot
  // accidentally merge their real chat into demo data.
  const isSample = result.sourceFiles.length === 1 && result.sourceFiles[0] === SAMPLE_CHAT_NAME;

  const hasTimestampedLinks = useMemo(
    () =>
      result.links.some(
        (link) => typeof link.timestampMs === "number" && Number.isFinite(link.timestampMs),
      ),
    [result.links],
  );

  const baseLinks = useMemo(() => {
    const list = includeDuplicates ? result.links : result.links.filter((l) => !l.duplicate);
    return list.filter(
      (link) =>
        !hiddenIds.has(link.canonicalKey) &&
        matchesDateRange(link.timestampMs, dateRange, undefined, customStart, customEnd),
    );
  }, [result.links, includeDuplicates, hiddenIds, dateRange, customStart, customEnd]);

  // Sorted unique senders from all links (for the auto-hiding sender filter).
  const senders = useMemo(() => {
    const set = new Set<string>();
    for (const link of result.links) {
      if (link.sender) set.add(link.sender);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [result.links]);

  // Only show the sender filter when there are >= 2 unique senders
  // (completely hidden for 1-sender self-chats).
  const showSenderFilter = senders.length >= 2;

  // Tag filter: auto-hiding — shown only when at least one non-hidden link has tags
  const tagsWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const link of baseLinks) {
      if (link.tags?.length) {
        for (const t of link.tags) {
          map.set(t, (map.get(t) ?? 0) + 1);
        }
      }
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [baseLinks]);

  const showTagFilter = tagsWithCounts.length > 0;

  // Effective tag: if the currently selected tag has been hidden (no links remain with that tag),
  // fall back to "All" so we never leave a ghost filter active.
  const effectiveTag = useMemo(() => {
    if (tag === "All") return "All";
    return tagsWithCounts.some(([t]) => t === tag) ? tag : "All";
  }, [tag, tagsWithCounts]);

  // preCategoryLinks = baseLinks after sender, tag, and search filters (everything EXCEPT category)
  const preCategoryLinks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = baseLinks.filter((link) => {
      if (showSenderFilter && sender !== "All" && link.sender !== sender) return false;
      if (showTagFilter && effectiveTag !== "All" && !link.tags?.includes(effectiveTag)) return false;
      if (q === "") return true;
      return (
        link.url.toLowerCase().includes(q) ||
        link.note.toLowerCase().includes(q) ||
        link.sender.toLowerCase().includes(q) ||
        link.category.toLowerCase().includes(q) ||
        link.tags?.some((t) => t.toLowerCase().includes(q))
      );
    });
    return list;
  }, [baseLinks, query, sender, showSenderFilter, effectiveTag, showTagFilter]);

  // counts derived from preCategoryLinks (so clicking a category pill keeps other pills visible with accurate counts)
  const counts = useMemo(() => {
    const map = new Map<LinkCategory, number>();
    for (const link of preCategoryLinks) {
      map.set(link.category, (map.get(link.category) ?? 0) + 1);
    }
    return map;
  }, [preCategoryLinks]);

  // filtered = preCategoryLinks after category filter + sort
  const filtered = useMemo(() => {
    const list = preCategoryLinks.filter((link) => {
      if (category !== "All" && link.category !== category) return false;
      return true;
    });
    // WhatsApp exports are chronological (oldest → newest).
    // Newest First: reverse so recent links appear at top.
    // Oldest First: preserve export order.
    return sortOrder === "newest" ? [...list].reverse() : list;
  }, [preCategoryLinks, category, sortOrder]);

  const visible = filtered.slice(0, visibleCount);
  const remaining = filtered.length - visible.length;
  const hasActiveFilters =
    query.trim() !== "" ||
    category !== "All" ||
    (showSenderFilter && sender !== "All") ||
    (dateRange !== "all" && dateRange !== "custom") ||
    (dateRange === "custom" && (customStart !== "" || customEnd !== "")) ||
    (showTagFilter && effectiveTag !== "All");
  const copyLabel =
    filtered.length === 0
      ? "Copy 0 Links"
      : category !== "All"
        ? `Copy ${filtered.length} ${category} Link${filtered.length === 1 ? "" : "s"}`
        : hasActiveFilters
          ? `Copy ${filtered.length} Filtered Link${filtered.length === 1 ? "" : "s"}`
          : `Copy All ${filtered.length} Link${filtered.length === 1 ? "" : "s"}`;
  const showSourceFile = result.sourceFiles.length > 1;

  const hideLink = (link: ExtractedLink) => {
    const id = link.canonicalKey;
    setHiddenState((prev) => {
      const current = prev.result === result ? prev.ids : EMPTY_HIDDEN;
      const next = new Set(current);
      next.add(id);
      return { result, ids: next };
    });
    onToast("Link hidden", {
      label: "Undo",
      onAction: () => {
        setHiddenState((prev) => {
          if (prev.result !== result) return prev;
          const next = new Set(prev.ids);
          next.delete(id);
          return { result: prev.result, ids: next };
        });
      },
    });
  };

  const restoreAllHidden = () => {
    setHiddenState({ result, ids: EMPTY_HIDDEN });
  };

  const handleExportText = () => {
    setDownloadOpen(false);
    downloadTextFile("tracedrop-links.txt", exportText(filtered), "text/plain;charset=utf-8");
    onToast(`Exported plain text · ${filtered.length} links`);
  };

  const handleExportCsv = () => {
    setDownloadOpen(false);
    downloadTextFile("tracedrop-links.csv", exportCsv(filtered), "text/csv;charset=utf-8");
    onToast(`Exported CSV · ${filtered.length} links`);
  };

  const handleExportBookmarks = () => {
    setDownloadOpen(false);
    downloadTextFile(
      "tracedrop-bookmarks.html",
      exportBookmarks(filtered),
      "text/html;charset=utf-8",
    );
    onToast(`Exported bookmarks .html · ${filtered.length} links`);
  };

  const handleExportMarkdown = () => {
    setDownloadOpen(false);
    downloadTextFile("tracedrop-links.md", exportMarkdown(filtered), "text/markdown;charset=utf-8");
    onToast(`Exported Markdown · ${filtered.length} links`);
  };

  const handleExportHtmlPage = () => {
    setDownloadOpen(false);
    downloadTextFile("tracedrop-links.html", exportHtmlPage(filtered), "text/html;charset=utf-8");
    onToast(`Exported clickable page · ${filtered.length} links`);
  };

  const downloadOptions = [
    { label: "Clickable Page (.html)", subtitle: "Tap to open links in any browser", onSelect: handleExportHtmlPage },
    { label: "Spreadsheet (.csv)", subtitle: "Excel & Google Sheets", onSelect: handleExportCsv },
    { label: "Browser Bookmarks (.html)", subtitle: "Import to Chrome, Edge, Firefox", onSelect: handleExportBookmarks },
    { label: "Plain Text (.txt)", subtitle: "Opens on any phone or PC", onSelect: handleExportText },
    { label: "Markdown (.md)", subtitle: "Notion, Obsidian & GitHub", onSelect: handleExportMarkdown },
  ];

  const handleCopyAll = async () => {
    const ok = await copyText(filtered.map((l) => l.url).join("\n"));
    onToast(ok ? `Copied ${filtered.length} link${filtered.length === 1 ? "" : "s"}` : "Copy failed — clipboard blocked");
  };

  const handleCopyLink = async (link: ExtractedLink) => {
    const ok = await copyText(link.url);
    onToast(ok ? "Link copied" : "Copy failed — clipboard blocked");
  };

  const clearFilters = () => {
    setQuery("");
    setCategory("All");
    setSender("All");
    setDateRange("all");
    setCustomStart("");
    setCustomEnd("");
    setTag("All");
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
              Processed offline · Your data stays on your device
            </p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {!isSample && (
              <button
                type="button"
                onClick={openAddFilesPicker}
                className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs gap-1.5 flex-1 sm:flex-none flex items-center justify-center`}
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                Add Chat
              </button>
            )}
            <input
              ref={setFileInputRef}
              type="file"
              accept=".txt,.zip,.json,.html"
              multiple
              className="hidden"
              aria-label="Choose one or more WhatsApp (.txt, .zip) or Telegram (.json, .html) exports to merge"
              onChange={handleAddFilesChange}
            />
            <div ref={downloadMenuRef} className="relative flex-1 sm:flex-none">
              <button
                ref={downloadButtonRef}
                type="button"
                onClick={() => setDownloadOpen((open) => !open)}
                disabled={filtered.length === 0}
                aria-expanded={downloadOpen}
                aria-haspopup="menu"
                aria-controls="download-menu"
                className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs w-full sm:w-auto flex items-center justify-center gap-1.5`}
              >
                <Download aria-hidden="true" className="h-3.5 w-3.5" />
                Download
                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 transition-transform ${downloadOpen ? "rotate-180" : ""}`}
                />
              </button>
              {downloadOpen && (
                <div
                  id="download-menu"
                  role="menu"
                  aria-label="Download links"
                  className={`${CARD} absolute left-0 sm:left-auto sm:right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] p-1.5`}
                >
                  {downloadOptions.map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      role="menuitem"
                      onClick={option.onSelect}
                      className="flex w-full min-w-0 flex-col items-start gap-0.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span className="w-full truncate text-sm font-bold text-ink">{option.label}</span>
                      <span className="w-full truncate text-xs text-muted">{option.subtitle}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={filtered.length === 0}
            className={`${PRIMARY_BUTTON} px-3 py-1.5 text-xs w-full sm:w-auto justify-center`}
          >
            <Link2 aria-hidden="true" className="h-3.5 w-3.5" />
            {copyLabel}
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
            className={`w-full ${INPUT_BASE} py-2 pl-9 pr-8 text-sm text-ink placeholder:text-muted`}
          />
          {query !== "" && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent rounded"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
        {hasTimestampedLinks && (
          <select
            value={dateRange}
            onChange={(event) => setDateRange(event.target.value as DateRangeOption)}
            aria-label="Filter by date range"
            className={`${INPUT_BASE} py-2 px-3 text-sm text-ink`}
          >
            {DATE_RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        )}
        {dateRange === "custom" && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-sm text-secondary whitespace-nowrap">
              From
              <input
                type="date"
                value={customStart}
                onChange={(event) => setCustomStart(event.target.value)}
                aria-label="Custom range start date"
                className={`${INPUT_BASE} min-w-0 py-2 px-3 text-sm text-ink`}
              />
            </label>
            <label className="flex items-center gap-1.5 text-sm text-secondary whitespace-nowrap">
              To
              <input
                type="date"
                value={customEnd}
                onChange={(event) => setCustomEnd(event.target.value)}
                aria-label="Custom range end date"
                className={`${INPUT_BASE} min-w-0 py-2 px-3 text-sm text-ink`}
              />
            </label>
          </div>
        )}
        {showSenderFilter && (
          <select
            value={sender}
            onChange={(event) => setSender(event.target.value)}
            aria-label="Filter by sender"
            className={`${INPUT_BASE} py-2 px-3 text-sm text-ink`}
          >
            <option value="All">From: Anyone</option>
            {senders.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}
        {showTagFilter && (
          <select
            value={effectiveTag}
            onChange={(event) => setTag(event.target.value)}
            aria-label="Filter by tag"
            className={`${INPUT_BASE} py-2 px-3 text-sm text-ink`}
          >
            <option value="All">Hashtag: All</option>
            {tagsWithCounts.map(([t, count]) => (
              <option key={t} value={t}>#{t} ({count})</option>
            ))}
          </select>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={includeDuplicates}
            aria-label="Include duplicates"
            onClick={() => setIncludeDuplicates((v) => !v)}
            className={`relative h-6 w-10 shrink-0 border focus-visible:outline-2 focus-visible:outline-accent rounded-full ${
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
          <span className="text-sm text-secondary whitespace-nowrap">Include Duplicates</span>
        </div>
        <div className="inline-flex items-center gap-1 border border-strong bg-subtle p-1 rounded-lg">
          <button
            type="button"
            role="tab"
            aria-selected={sortOrder === "newest"}
            aria-label="Sort newest first"
            onClick={() => setSortOrder("newest")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent rounded-lg transition-colors ${
              sortOrder === "newest" ? SEGMENTED_TAB_ACTIVE : SEGMENTED_TAB_INACTIVE
            }`}
          >
            <ArrowUpDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            Newest
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sortOrder === "oldest"}
            aria-label="Sort oldest first"
            onClick={() => setSortOrder("oldest")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent rounded-lg transition-colors ${
              sortOrder === "oldest" ? SEGMENTED_TAB_ACTIVE : SEGMENTED_TAB_INACTIVE
            }`}
          >
            Oldest
          </button>
        </div>
      </div>

      <div className="mt-4">
        <CategoryPills counts={counts} total={preCategoryLinks.length} active={category} onSelect={setCategory} />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {hasActiveFilters
            ? `Showing ${filtered.length} of ${baseLinks.length} links`
            : `Showing ${filtered.length} link${filtered.length === 1 ? "" : "s"}`}
        </p>
        <button
          type="button"
          onClick={handleCopyAll}
          disabled={filtered.length === 0}
          className={`${SECONDARY_BUTTON} px-3 py-1.5 text-xs`}
        >
          <Link2 aria-hidden="true" className="h-3.5 w-3.5" />
          {copyLabel}
        </button>
      </div>

      {hiddenIds.size > 0 && (
        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <span>{hiddenIds.size} hidden</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={restoreAllHidden}
            className="font-medium text-secondary underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-accent rounded"
          >
            Restore all
          </button>
        </div>
      )}

      <div className="mt-4">
        {filtered.length === 0 ? (
          <div className={`${CARD} px-4 py-10 text-center rounded-xl`}>
            <p className="text-sm text-secondary">
              {result.links.length === 0
                ? "No links found in this file."
                : "No links match your current filters."}
            </p>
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
            <LinkList
              links={visible}
              onCopyLink={handleCopyLink}
              onHideLink={hideLink}
              showSourceFile={showSourceFile}
            />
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