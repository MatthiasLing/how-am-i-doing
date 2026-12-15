import { useCallback, useMemo, useState, type CSSProperties } from "react";
import chroma from "chroma-js";
import { numericValues, type Category } from "../categories";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

type CategoryValue = number | boolean;
type CategoryEntryState = {
  value: CategoryValue;
  onChange: (value: CategoryValue) => void;
};

const scoreColors = ["#f17e7e", "#f4e7b9", "#407755"];
const scoreScale = chroma.scale(scoreColors).mode("lch");
const showDevData = import.meta.env.DEV;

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
        <output>{category.type === "numeric" ? value : value ? "Yes" : "No"}</output>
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
                onClick={() => onChange(score)}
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
              onClick={() => onChange(selectedValue)}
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

function useCategoryEntries(categories: Category[]) {
  const [values, setValues] = useState<Record<string, CategoryValue>>(
    () => Object.fromEntries(categories.map((category) => [category.key, category.initialValue])),
  );
  const setCategoryValue = useCallback((key: string, value: CategoryValue) => {
    setValues((current) => ({ ...current, [key]: value }));
  }, []);

  return useMemo<Record<string, CategoryEntryState>>(
    () => Object.fromEntries(
      categories.map((category) => [
        category.key,
        {
          value: values[category.key] ?? category.initialValue,
          onChange: (value: CategoryValue) => setCategoryValue(category.key, value),
        },
      ]),
    ),
    [categories, setCategoryValue, values],
  );
}

export default function DailyEntryPanel({ categories }: { categories: Category[] }) {
  const entries = useCategoryEntries(categories);

  if (!showDevData) {
    return (
      <section className="placeholder entry-placeholder" aria-label="Daily entry placeholder">
        <p className="date-label">Today</p>
        <span>Daily entry placeholder</span>
        <small>Scores and the journal editor will live here.</small>
      </section>
    );
  }

  return (
    <section className="entry-panel" aria-label="Daily entry">
      <p className="date-label">Today</p>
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
