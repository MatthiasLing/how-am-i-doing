import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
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
const today = new Date();

export default function MonthView({
  categories,
  date,
  hasVault,
  onNavigateMonth,
  vaultPath,
  scoreCategoryKeys,
}: {
  categories: Category[];
  date: Date;
  hasVault: boolean;
  onNavigateMonth: (offset: number) => void;
  vaultPath: string | null;
  scoreCategoryKeys: string[];
}) {
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(date);
  const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
  const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const isCurrentMonth =
    today.getFullYear() === date.getFullYear() && today.getMonth() === date.getMonth();
  const rangeDays = useRangeDays(monthStart, monthEnd, hasVault, vaultPath, scoreCategoryKeys);
  const [selectedDate, setSelectedDate] = useState(() =>
    formatDate(isCurrentMonth ? today : monthStart),
  );
  useEffect(() => {
    setSelectedDate(formatDate(isCurrentMonth ? today : monthStart));
  }, [isCurrentMonth, monthStart.getTime()]);
  const [liveScores, setLiveScores] = useState<Record<string, number | null>>({});
  const handleScoreChange = useCallback((score: number | null) => {
    setLiveScores((current) => ({ ...current, [selectedDate]: score }));
  }, [selectedDate]);
  const goToPreviousMonth = useCallback(() => onNavigateMonth(-1), [onNavigateMonth]);
  const goToNextMonth = useCallback(() => onNavigateMonth(1), [onNavigateMonth]);

  const days = useMemo(() => {
    const calendarDays = buildCalendarDays(date, !hasVault);
    if (!hasVault || !rangeDays) return calendarDays;

    const scores = new Map(
      rangeDays.map((day) => [day.date, day.overall ?? undefined]),
    );
    const errors = new Map(
      rangeDays.map((day) => [day.date, day.error ?? undefined]),
    );
    return calendarDays.map((day) => {
      if (!day) return day;
      const dayDate = new Date(date.getFullYear(), date.getMonth(), day.day);
      const dateKey = formatDate(dayDate);
      const liveScore = liveScores[dateKey];
      return {
        ...day,
        error: errors.get(dateKey),
        score: liveScore !== undefined ? (liveScore ?? undefined) : scores.get(dateKey),
      };
    });
  }, [date, hasVault, liveScores, rangeDays]);

  return (
    <section className="view-panel" aria-labelledby="month-heading">
      <div className="period-navigation">
        <button
          aria-label="Previous month"
          className="period-navigation-button"
          onClick={goToPreviousMonth}
          type="button"
        >
          ←
        </button>
        <p className="period-label" id="month-heading">{monthLabel}</p>
        <button
          aria-label="Next month"
          className="period-navigation-button"
          onClick={goToNextMonth}
          type="button"
        >
          →
        </button>
      </div>

      <div className="month-layout">
        <section className="calendar-card" aria-label={`${monthLabel} calendar`}>
          <div className="weekday-row" aria-hidden="true">
            {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
          </div>
          <div className="calendar-grid">
            {days.map((value, index) => {
              if (!value) return <span className="calendar-day empty" key={`empty-${index}`} />;

              const { day, error, score } = value;
              const dateKey = formatDate(new Date(date.getFullYear(), date.getMonth(), day));
              const hasScore = score !== undefined;
              const hasError = error !== undefined;
              const isToday = isCurrentMonth && day === today.getDate();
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
          onScoreChange={handleScoreChange}
          vaultPath={vaultPath}
          scoreCategoryKeys={scoreCategoryKeys}
        />
      </div>
    </section>
  );
}
