import type { ParseStats } from "../types/chat";
import { CARD_LG } from "./classes";

interface StatCardsProps {
  stats: ParseStats;
}

const STAT_DEFS: ReadonlyArray<{ key: keyof ParseStats; label: string; accent?: boolean }> = [
  { key: "uniqueLinks", label: "Links Found" },
  { key: "duplicatesSkipped", label: "Duplicates Removed" },
  { key: "trackingRemoved", label: "Trackers Cleaned", accent: true },
  { key: "privateTextsIgnored", label: "Messages Ignored" },
];

/** 4 plain-English stat cards — 4-col desktop, 2x2 mobile (compact p-3 on mobile). Burnt Amber only on "Trackers Cleaned". */
export default function StatCards({ stats }: StatCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {STAT_DEFS.map((def) => (
        <div key={def.key} className={`${CARD_LG} p-3 sm:p-4`}>
          <div
            className={`font-mono tabular-nums ${def.accent ? "text-accent" : "text-ink"} text-xl sm:text-2xl`}
          >
            {stats[def.key]}
          </div>
          <div className="mt-1 text-xs text-secondary sm:text-sm">{def.label}</div>
        </div>
      ))}
    </div>
  );
}