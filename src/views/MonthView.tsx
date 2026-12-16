import { useMemo, useState, type CSSProperties } from "react";
import type { Category } from "../categories";
import DailyEntryPanel from "../components/DailyEntryPanel";
import { buildCalendarDays, devMaxScore } from "../dev";
import { formatDate, useRangeDays } from "../range";
import { scoreColor } from "../scores";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const legendScores = [0, 2.5, 5, 7.5, devMaxScore];
const currentDate = new Date();
const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
const monthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

export default function MonthView({
  categories,
  hasVault,
  vaultPath,
}: {
  categories: Category[];
  hasVault: boolean;
  vaultPath: string | null;
}) {
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(currentDate);
  const rangeDays = useRangeDays(monthStart, monthEnd, hasVault, vaultPath);
  const [selectedDate, setSelectedDate] = useState(() => formatDate(currentDate));

  const days = useMemo(() => {
    const calendarDays = buildCalendarDays(currentDate, !hasVault);
    if (!hasVault || !rangeDays) return calendarDays;

    const scores = new Map(
      rangeDays.map((day) => [day.date, day.overall ?? undefined]),
    );
    const errors = new Map(
      rangeDays.map((day) => [day.date, day.error ?? undefined]),
    );
    return calendarDays.map((day) => {
      if (!day) return day;
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day.day);
      const dateKey = formatDate(date);
      return { ...day, error: errors.get(dateKey), score: scores.get(dateKey) };
    });
  }, [hasVault, rangeDays]);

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

              const { day, error, score } = value;
              const dateKey = formatDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), day));
              const hasScore = score !== undefined;
              const hasError = error !== undefined;
              const isToday = day === currentDate.getDate();
              const isSelected = selectedDate === dateKey;
              const className = `calendar-day ${hasScore ? "has-score" : "unscored"}${hasError ? " invalid" : ""}${isToday ? " today" : ""}${isSelected ? " selected-day" : ""}`;
              const style: ScoreStyle | undefined = hasScore
                ? { "--score-color": scoreColor(score) }
                : undefined;

              return (
                <button
                  className={className}
                  key={day}
                  style={style}
                  type="button"
                  aria-current={isToday ? "date" : undefined}
                  aria-label={`${monthLabel}, ${day}${hasError ? ", invalid entry" : hasScore ? `, score ${score}` : ", no score"}`}
                  onClick={() => setSelectedDate(dateKey)}
                  title={hasError ? "This entry could not be read." : undefined}
                >
                  <span className="day-number" aria-hidden="true">{day}</span>
                  {hasScore && <span className="day-score" aria-hidden="true">{score}</span>}
                  {hasError && <span className="day-warning" aria-hidden="true">!</span>}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend" aria-label="Score legend">
            <span className="legend-scale" aria-hidden="true">
              {legendScores.map((score) => (
                <i key={score} style={{ backgroundColor: scoreColor(score) }} />
              ))}
            </span>
          </div>
        </section>
        <DailyEntryPanel
          categories={categories}
          date={selectedDate}
          hasVault={hasVault}
          key={selectedDate}
          vaultPath={vaultPath}
        />
      </div>
    </section>
  );
}
