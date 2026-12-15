import { useMemo, useState, type CSSProperties } from "react";
import chroma from "chroma-js";
import { numericValues, type Category } from "../categories";
import { buildCalendarDays, devMaxScore, isDevMode } from "../dev";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const scoreColors = ["#f17e7e", "#f4e7b9", "#407755"];
const scoreScale = chroma.scale(scoreColors).mode("lch");
const legendScores = [0, 2.5, 5, 7.5, devMaxScore];
const currentDate = new Date();

function CategoryEntry({
  category,
  value,
  onChange,
}: {
  category: Category;
  value: number | boolean;
  onChange: (value: number | boolean) => void;
}) {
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
          {numericValues(category).map((score) => {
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

export default function MonthView({ categories }: { categories: Category[] }) {
  const [categoryValues, setCategoryValues] = useState<Record<string, number | boolean>>(
    () => Object.fromEntries(categories.map((category) => [category.key, category.initialValue])),
  );
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(currentDate);
  const days = useMemo(() => buildCalendarDays(currentDate), []);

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
                ? { "--score-color": scoreScale(score / devMaxScore).hex() }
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
                <i key={score} style={{ backgroundColor: scoreScale(score / devMaxScore).hex() }} />
              ))}
            </span>
          </div>
        </section>
        {isDevMode ? (
          <section className="entry-panel" aria-label="Daily entry">
            <p className="date-label">Today</p>
            <div className="category-list">
              {categories.map((category) => (
                <CategoryEntry
                  category={category}
                  key={category.key}
                  onChange={(value) => setCategoryValues((current) => ({ ...current, [category.key]: value }))}
                  value={categoryValues[category.key] ?? category.initialValue}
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
