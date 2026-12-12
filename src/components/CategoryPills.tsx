import { LINK_CATEGORIES, type LinkCategory } from "../types/chat";

interface CategoryPillsProps {
  counts: ReadonlyMap<LinkCategory, number>;
  total: number;
  active: LinkCategory | "All";
  onSelect: (category: LinkCategory | "All") => void;
}

/**
 * `All` plus auto-hiding pills for categories with > 0 links.
 * Active pill is solid matte ink; counts are JetBrains Mono tabular-nums.
 */
export default function CategoryPills({ counts, total, active, onSelect }: CategoryPillsProps) {
  const visible = LINK_CATEGORIES.filter((category) => (counts.get(category) ?? 0) > 0);
  const base =
    "inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent sm:text-sm";

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Filter by category">
      <button
        type="button"
        aria-pressed={active === "All"}
        onClick={() => onSelect("All")}
        className={`${base} ${
          active === "All"
            ? "border-ink bg-ink text-canvas"
            : "border-hairline bg-card text-secondary hover:bg-subtle"
        }`}
      >
        All <span className="font-mono tabular-nums">{total}</span>
      </button>
      {visible.map((category) => {
        const isActive = active === category;
        return (
          <button
            key={category}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(category)}
            className={`${base} ${
              isActive
                ? "border-ink bg-ink text-canvas"
                : "border-hairline bg-card text-secondary hover:bg-subtle"
            }`}
          >
            {category} <span className="font-mono tabular-nums">{counts.get(category) ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
