import { useCallback, useMemo, type CSSProperties } from "react";
import { buildCalendarDays } from "../dev";
import { formatDate, useRangeDays } from "../range";
import { scoreColor } from "../scores";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short" });

export default function YearView({
  date,
  hasVault,
  onNavigateYear,
  onSelectMonth,
  vaultPath,
  scoreCategoryKeys,
}: {
  date: Date;
  hasVault: boolean;
  onNavigateYear: (offset: number) => void;
  onSelectMonth: (date: Date) => void;
  vaultPath: string | null;
  scoreCategoryKeys: string[];
}) {
  const year = date.getFullYear();
  const goToPreviousYear = useCallback(() => onNavigateYear(-1), [onNavigateYear]);
  const goToNextYear = useCallback(() => onNavigateYear(1), [onNavigateYear]);
  const rangeDays = useRangeDays(
    new Date(year, 0, 1),
    new Date(year, 11, 31),
    hasVault,
    vaultPath,
    scoreCategoryKeys,
  );

  const months = useMemo(() => {
    const scores = new Map(
      (rangeDays ?? []).map((day) => [day.date, day.overall ?? undefined]),
    );

    return Array.from({ length: 12 }, (_, month) => {
      const firstOfMonth = new Date(year, month, 1);
      const days = buildCalendarDays(firstOfMonth, !hasVault).map((day) => {
        if (!day || !hasVault) return day;
        return { ...day, score: scores.get(formatDate(new Date(year, month, day.day))) };
      });
      return { days, date: firstOfMonth, label: monthLabel.format(firstOfMonth) };
    });
  }, [hasVault, rangeDays, year]);

  return (
    <section className="view-panel" aria-labelledby="year-heading">
      <div className="period-navigation">
        <button
          aria-label="Previous year"
          className="period-navigation-button"
          onClick={goToPreviousYear}
          type="button"
        >
          ←
        </button>
        <p className="period-label" id="year-heading">{year}</p>
        <button
          aria-label="Next year"
          className="period-navigation-button"
          onClick={goToNextYear}
          type="button"
        >
          →
        </button>
      </div>
      <div className="year-grid">
        {months.map(({ date, days, label }) => (
          <button
            className="year-month"
            key={label}
            type="button"
            aria-label={`Open ${label} ${year} in month view`}
            onClick={() => onSelectMonth(date)}
          >
            <span className="year-month-label">{label}</span>
            <span className="year-month-days" aria-hidden="true">
              {days.map((value, index) => {
                if (!value) return <span className="year-day empty" key={`empty-${index}`} />;

                const { day, score } = value;
                const hasScore = score !== undefined;
                const style: ScoreStyle | undefined = hasScore
                  ? { "--score-color": scoreColor(score) }
                  : undefined;

                return (
                  <span
                    className={`year-day ${hasScore ? "has-score" : "unscored"}`}
                    key={day}
                    style={style}
                  />
                );
              })}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
