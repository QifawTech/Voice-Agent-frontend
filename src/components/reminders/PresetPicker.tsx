import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { ReminderPreset } from "@/types/reminder";

/**
 * Start from one of the 190 presets.
 *
 * The problem: an owner setting up Amma's passport reminder should not have to
 * know that a passport wants warnings nine months, three months and one month
 * ahead, or that a bill wants a follow-up two days after. The preset knows.
 * Picking one fills the form; every value stays editable.
 *
 * The list comes from the server's catalogue, so a new preset needs no change
 * here.
 */

interface Props {
  presets: ReminderPreset[];
  selectedId: string | null;
  onPick: (preset: ReminderPreset) => void;
  onClear: () => void;
}

const VISIBLE = 18;

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export default function PresetPicker({ presets, selectedId, onPick, onClear }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(presets.map((p) => p.category))).sort(),
    [presets],
  );

  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return presets.filter((p) => {
      if (category && p.category !== category) return false;
      if (words.length === 0) return true;
      const haystack = `${p.label} ${p.keywords} ${p.category} ${p.intent}`.toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
  }, [presets, query, category]);

  const selected = presets.find((p) => p.id === selectedId) ?? null;
  const shown = showAll ? matches : matches.slice(0, VISIBLE);

  return (
    <div className="space-y-3">
      {selected && (
        <div className="flex items-center justify-between rounded-ctl border border-accent/40 bg-accent/10 px-3 py-2">
          <span className="text-sm text-text">
            Started from <span className="font-medium">{selected.label}</span>
            <span className="text-text-dim"> · {titleCase(selected.category)}</span>
          </span>
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-xs font-medium text-text-muted hover:text-text"
            aria-label="Stop using this preset"
          >
            <X size={13} /> Clear
          </button>
        </div>
      )}

      <div className="relative">
        <Search
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-dim"
        />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowAll(false);
          }}
          placeholder={`Search ${presets.length} presets: passport, BP tablet, rent, flight…`}
          className="w-full rounded-ctl border border-border bg-bg-card py-2 pl-9 pr-3 text-sm text-text outline-none focus:border-accent"
          aria-label="Search presets"
        />
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter presets by category">
        <button
          type="button"
          onClick={() => setCategory(null)}
          aria-pressed={category === null}
          className={
            category === null
              ? "rounded-full border border-accent bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent"
              : "rounded-full border border-border px-2.5 py-0.5 text-xs text-text-muted hover:border-border-light"
          }
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCategory(category === c ? null : c);
              setShowAll(false);
            }}
            aria-pressed={category === c}
            className={
              category === c
                ? "rounded-full border border-accent bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent"
                : "rounded-full border border-border px-2.5 py-0.5 text-xs text-text-muted hover:border-border-light"
            }
          >
            {titleCase(c)}
          </button>
        ))}
      </div>

      {matches.length === 0 ? (
        <p className="text-sm text-text-dim">
          No preset matches. Start from a blank reminder below instead; every field still works.
        </p>
      ) : (
        <div className="grid max-h-72 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => {
            const on = p.id === selectedId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onPick(p)}
                aria-pressed={on}
                className={
                  on
                    ? "rounded-ctl border border-accent bg-accent/10 px-3 py-2 text-left"
                    : "rounded-ctl border border-border px-3 py-2 text-left hover:border-border-light"
                }
              >
                <span className="block text-sm font-medium text-text">{p.label}</span>
                <span className="block text-xs text-text-dim">
                  {titleCase(p.category)} ·{" "}
                  {p.schedule_kind === "repeating"
                    ? "repeats"
                    : p.schedule_kind === "expiry"
                      ? "expires"
                      : "once"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!showAll && matches.length > VISIBLE && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="text-xs font-medium text-accent hover:underline"
        >
          Show all {matches.length}
        </button>
      )}
    </div>
  );
}
