import { useCallback, useMemo, useState, type CSSProperties } from "react";
import chroma from "chroma-js";

type CalendarDay = {
  day: number;
  score?: number;
};

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

type DevCategory =
  | { key: string; label: string; type: "numeric"; initialValue: number }
  | { key: string; label: string; type: "boolean"; initialValue: boolean };

type CategoryValue = number | boolean;
type CategoryEntryState = {
  value: CategoryValue;
  onChange: (value: CategoryValue) => void;
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const scoreColors = ["#f17e7e", "#f4e7b9", "#407755"];
const scoreScale = chroma.scale(scoreColors).mode("lch");
const maxScore = 10;
const legendScores = [0, 2.5, 5, 7.5, maxScore];
const currentDate = new Date();
const showDevData = import.meta.env.DEV;
const devCategories: DevCategory[] = [
  { key: "health", label: "Health", type: "numeric", initialValue: 7 },
  { key: "work", label: "Work", type: "numeric", initialValue: 5 },
  { key: "called-family", label: "Called family", type: "boolean", initialValue: true },
];
const numericScores = Array.from({ length: maxScore + 1 }, (_, score) => score);

function randomScore() {
  return Number((Math.random() * maxScore).toFixed(1));
}

function buildCalendarDays(date: Date, includeScores: boolean): (CalendarDay | null)[] {
  const firstWeekday = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

  return Array.from({ length: firstWeekday + daysInMonth }, (_, index) => {
    if (index < firstWeekday) return null;

    const day = index - firstWeekday + 1;
    const hasScore = includeScores && Math.random() > 0.25;

    return {
      day,
      score: hasScore ? randomScore() : undefined,
    };
  });
}

function CategoryEntry({
  category,
  entry,
}: {
  category: DevCategory;
  entry: CategoryEntryState;
}) {
  const { value, onChange } = entry;
  return (
    <div className="category-entry">
      <div className="category-heading">
        <span>{category.label}</span>
        <output>{category.type === "numeric" ? value : value ? "Yes" : "No"}</output>
      </div>

      {category.type === "numeric" ? (
        <div className="score-options" aria-label={`${category.label} score`} role="radiogroup">
          {numericScores.map((score) => (
            <button
              aria-checked={value === score}
              aria-label={`${category.label}, score ${score}`}
              className={value === score ? "score-option selected" : "score-option"}
              key={score}
              onClick={() => onChange(score)}
              role="radio"
              style={{ "--score-color": scoreScale(score / maxScore).hex() } as ScoreStyle}
              type="button"
            >
              {score}
            </button>
          ))}
        </div>
      ) : (
        <div className="boolean-options" aria-label={category.label} role="radiogroup">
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

function useCategoryEntries(categories: DevCategory[]) {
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

export default function MonthView() {
  const categoryEntries = useCategoryEntries(devCategories);
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(currentDate);
  const days = useMemo(() => buildCalendarDays(currentDate, showDevData), []);

  return (
    <section className="view-panel" aria-labelledby="month-heading">
      <p className="period-label" id="month-heading">{monthLabel}</p>

      <div className="month-layout">
        <section className="calendar-card" aria-label={`${monthLabel} calendar`}>
          <div className="weekday-row" aria-hidden="true">
            {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
          </div>
          <div className="calendar-grid">
            {days.map((value, index) => {
              if (!value) return <span className="calendar-day empty" key={`empty-${index}`} />;

              const { day, score } = value;
              const hasScore = score !== undefined;
              const isToday = day === currentDate.getDate();
              const className = `calendar-day ${hasScore ? "has-score" : "unscored"}${isToday ? " today" : ""}`;
              const style: ScoreStyle | undefined = hasScore
                ? { "--score-color": scoreScale(score / maxScore).hex() }
                : undefined;

              return (
                <button
                  className={className}
                  key={day}
                  style={style}
                  type="button"
                  aria-current={isToday ? "date" : undefined}
                  aria-label={`${monthLabel}, ${day}${hasScore ? `, score ${score}` : ", no score"}`}
                >
                  <span className="day-number" aria-hidden="true">{day}</span>
                  {hasScore && <span className="day-score" aria-hidden="true">{score}</span>}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend" aria-label="Score legend">
            <span className="legend-scale" aria-hidden="true">
              {legendScores.map((score) => (
                <i key={score} style={{ backgroundColor: scoreScale(score / maxScore).hex() }} />
              ))}
            </span>
          </div>
        </section>
        {showDevData ? (
          <section className="entry-panel" aria-label="Daily entry">
            <p className="date-label">Today</p>
            <div className="category-list">
              {devCategories.map((category) => (
                <CategoryEntry
                  category={category}
                  entry={categoryEntries[category.key]}
                  key={category.key}
                />
              ))}
            </div>
          </section>
        ) : (
          <section className="placeholder entry-placeholder" aria-label="Daily entry placeholder">
            <p className="date-label">Today</p>
            <span>Daily entry placeholder</span>
            <small>Scores and the journal editor will live here.</small>
          </section>
        )}
      </div>
    </section>
  );
}
