import { LINK_CATEGORIES, type LinkCategory } from "../types/chat";
import { PILL_BASE, PILL_ACTIVE, PILL_INACTIVE } from "./classes";

interface CategoryPillsProps {
  counts: ReadonlyMap<LinkCategory, number>;
  total: number;
  active: LinkCategory | "All";
  onSelect: (category: LinkCategory | "All") => void;
}

/**
 * `All` plus auto-hiding pills for categories with > 0 links.
 * Active pill is solid matte ink; counts are JetBrains Mono tabular-nums.
 * Pills use rounded-full with card surface + 1px border + subtle bevel for tappable affordance (M4.7).
 * Mobile (< 640px): horizontal scroll, single row. Desktop: wraps cleanly.
 */
export default function CategoryPills({ counts, total, active, onSelect }: CategoryPillsProps) {
  const visible = LINK_CATEGORIES.filter((category) => (counts.get(category) ?? 0) > 0);

  return (
    <div className="flex flex-nowrap overflow-x-auto gap-2.5 pb-1 sm:flex-wrap sm:pb-0" aria-label="Filter by category" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={active === "All"}
        aria-pressed={active === "All"}
        onClick={() => onSelect("All")}
        className={`${PILL_BASE} shrink-0 ${active === "All" ? PILL_ACTIVE : PILL_INACTIVE}`}
      >
        All <span className="font-mono tabular-nums">{total}</span>
      </button>
      {visible.map((category) => {
        const isActive = active === category;
        return (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-pressed={isActive}
            onClick={() => onSelect(category)}
            className={`${PILL_BASE} shrink-0 ${isActive ? PILL_ACTIVE : PILL_INACTIVE}`}
          >
            {category} <span className="font-mono tabular-nums">{counts.get(category) ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}