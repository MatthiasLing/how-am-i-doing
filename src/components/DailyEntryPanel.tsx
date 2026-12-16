import { useCallback, useMemo, useState, type CSSProperties } from "react";
import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import chroma from "chroma-js";
import { numericValues, type Category } from "../categories";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

type CategoryValue = number | boolean | undefined;
type CategoryEntryState = {
  value: CategoryValue;
  onChange: (value: CategoryValue) => void;
};

type LoadedDay = {
  data: {
    scores: Record<string, boolean | number | null>;
  };
};
type LoadError = { error: string };

const scoreColors = ["#f17e7e", "#f4e7b9", "#407755"];
const scoreScale = chroma.scale(scoreColors).mode("lch");
const showDevData = import.meta.env.DEV;

function formatDateLabel(date: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function CategoryEntry({
  category,
  entry,
}: {
  category: Category;
  entry: CategoryEntryState;
}) {
  const { value, onChange } = entry;
  const values = useMemo(
    () => category.type === "numeric" ? numericValues(category) : [],
    [category],
  );

  return (
    <div className="category-entry">
      <div className="category-heading">
        <div>
          <span>{category.name}</span>
          {category.description && <p className="category-description">{category.description}</p>}
        </div>
        <output>
          {value === undefined ? "—" : category.type === "numeric" ? value : value ? "Yes" : "No"}
        </output>
      </div>

      {category.type === "numeric" ? (
        <div className="score-options" aria-label={`${category.name} score`} role="radiogroup">
          {values.map((score) => {
            const progress = category.max === category.min
              ? 0
              : (score - category.min) / (category.max - category.min);

            return (
              <button
                aria-checked={value === score}
                aria-label={`${category.name}, score ${score}`}
                className={value === score ? "score-option selected" : "score-option"}
                key={score}
                onClick={() => onChange(value === score ? undefined : score)}
                role="radio"
                style={{ "--score-color": scoreScale(progress).hex() } as ScoreStyle}
                type="button"
              >
                {score}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="boolean-options" aria-label={category.name} role="radiogroup">
          {[true, false].map((selectedValue) => (
            <button
              aria-checked={value === selectedValue}
              className={value === selectedValue ? "boolean-option selected" : "boolean-option"}
              key={String(selectedValue)}
              onClick={() => onChange(value === selectedValue ? undefined : selectedValue)}
              role="radio"
              type="button"
            >
              {selectedValue ? "Yes" : "No"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function useCategoryEntries(
  categories: Category[],
  loadedValues?: Record<string, boolean | number | null>,
) {
  const [values, setValues] = useState<Record<string, CategoryValue>>(
    () => Object.fromEntries(categories.map((category) => [category.key, undefined])),
  );
  useEffect(() => {
    setValues(Object.fromEntries(
      categories.map((category) => [
        category.key,
        loadedValues?.[category.key] ?? undefined,
      ]),
    ));
  }, [categories, loadedValues]);
  const setCategoryValue = useCallback((key: string, value: CategoryValue) => {
    setValues((current) => ({ ...current, [key]: value }));
  }, []);

  return useMemo<Record<string, CategoryEntryState>>(
    () => Object.fromEntries(
      categories.map((category) => [
        category.key,
        {
          value: values[category.key],
          onChange: (value: CategoryValue) => setCategoryValue(category.key, value),
        },
      ]),
    ),
    [categories, setCategoryValue, values],
  );
}

export default function DailyEntryPanel({
  categories,
  date,
  hasVault,
  vaultPath,
}: {
  categories: Category[];
  date: string;
  hasVault: boolean;
  vaultPath: string | null;
}) {
  const [loadedEntry, setLoadedEntry] = useState<LoadedDay | null | LoadError | undefined>(undefined);
  const loadedScores = loadedEntry && "data" in loadedEntry ? loadedEntry.data.scores : undefined;
  const entries = useCategoryEntries(categories, loadedScores);

  useEffect(() => {
    if (!hasVault || !vaultPath) {
      setLoadedEntry(undefined);
      return;
    }

    let active = true;
    invoke<LoadedDay | null>("load_day", { date, vaultPath })
      .then((entry) => active && setLoadedEntry(entry))
      .catch((error: unknown) => active && setLoadedEntry({ error: String(error) }));

    return () => {
      active = false;
    };
  }, [date, hasVault, vaultPath]);

  const dateLabel = formatDateLabel(date);

  if (hasVault && loadedEntry === undefined) {
    return (
      <section className="placeholder entry-placeholder" aria-label="Daily entry placeholder">
        <p className="date-label">{dateLabel}</p>
        <span>Loading entry…</span>
      </section>
    );
  }

  if (hasVault && loadedEntry && "error" in loadedEntry) {
    return (
      <section className="placeholder entry-placeholder" aria-label="Daily entry error">
        <p className="date-label">{dateLabel}</p>
        <span>Entry could not be read</span>
        <small>{loadedEntry.error}</small>
      </section>
    );
  }

  if (!showDevData && !hasVault) {
    return (
      <section className="placeholder entry-placeholder" aria-label="Daily entry placeholder">
        <p className="date-label">{dateLabel}</p>
        <span>Daily entry placeholder</span>
        <small>Scores and the journal editor will live here.</small>
      </section>
    );
  }

  return (
    <section className="entry-panel" aria-label="Daily entry">
      <p className="date-label">{dateLabel}</p>
      <div className="category-list">
        {categories.map((category) => (
          <CategoryEntry
            category={category}
            entry={entries[category.key]}
            key={category.key}
          />
        ))}
      </div>
    </section>
  );
}
