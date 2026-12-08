import { useAsync, useDebounced } from "@/lib/hooks";
import { api } from "@/lib/api";
import type { SearchSuggestion } from "@shared/types";
import { Icon } from "@/components/ui";

const ICON_BY_TYPE: Record<SearchSuggestion["type"], string> = {
  restaurant: "store",
  plat: "label",
  cuisine: "search",
  categorie: "label",
  ambiance: "sparkles",
  equipement: "check",
  intention: "sparkles",
};

export function SearchSuggestions({
  query,
  onPick,
  lat,
  lng,
  className = "",
}: {
  query: string;
  onPick: (value: string) => void;
  lat?: number;
  lng?: number;
  className?: string;
}) {
  const debounced = useDebounced(query, 180);
  const state = useAsync(
    () =>
      debounced.trim().length >= 2
        ? api.searchSuggestions({ q: debounced, lat, lng })
        : Promise.resolve({ suggestions: [] }),
    [debounced, lat, lng],
  );

  const suggestions = state.data?.suggestions ?? [];
  if (debounced.trim().length < 2 || !suggestions.length) return null;

  return (
    <div className={`mt-2 flex flex-wrap gap-1.5 ${className}`}>
      {suggestions.map((suggestion, index) => (
        <button
          key={`${suggestion.type}-${suggestion.value}-${index}`}
          type="button"
          onClick={() => onPick(suggestion.value)}
          className="chip inline-flex items-center gap-1.5 text-[0.72rem]"
          title={`Rechercher ${suggestion.label}`}
        >
          <Icon name={ICON_BY_TYPE[suggestion.type]} size={12} />
          {suggestion.label}
        </button>
      ))}
    </div>
  );
}