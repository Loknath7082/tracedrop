import type { ParseStats } from "../types/chat";
import { CARD_LG } from "./classes";

interface StatCardsProps {
  stats: ParseStats;
}

const STAT_DEFS: ReadonlyArray<{ key: keyof ParseStats; label: string; accent?: boolean }> = [
  { key: "uniqueLinks", label: "Unique Links Found" },
  { key: "duplicatesSkipped", label: "Duplicates Skipped" },
  { key: "trackingRemoved", label: "Tracking Removed", accent: true },
  { key: "privateTextsIgnored", label: "Private Texts Ignored" },
];

/** 4 plain-English stat cards — 4-col desktop, 2x2 mobile. Burnt Amber only on "Tracking Removed". */
export default function StatCards({ stats }: StatCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {STAT_DEFS.map((def) => (
        <div key={def.key} className={`${CARD_LG} p-4`}>
          <div
            className={`font-mono text-2xl tabular-nums ${def.accent ? "text-accent" : "text-ink"}`}
          >
            {stats[def.key]}
          </div>
          <div className="mt-1 text-xs text-secondary sm:text-sm">{def.label}</div>
        </div>
      ))}
    </div>
  );
}