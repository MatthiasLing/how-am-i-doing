import { useMemo, type CSSProperties } from "react";
import { buildCalendarDays } from "../dev";
import { formatDate, useRangeDays } from "../range";
import { scoreColor } from "../scores";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

const currentDate = new Date();
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short" });

export default function YearView({
  hasVault,
  vaultPath,
}: {
  hasVault: boolean;
  vaultPath: string | null;
}) {
  const year = currentDate.getFullYear();
  const rangeDays = useRangeDays(
    new Date(year, 0, 1),
    new Date(year, 11, 31),
    hasVault,
    vaultPath,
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
      return { days, label: monthLabel.format(firstOfMonth) };
    });
  }, [hasVault, rangeDays, year]);

  return (
    <section className="view-panel" aria-labelledby="year-heading">
      <p className="period-label" id="year-heading">{year}</p>
      <div className="year-grid">
        {months.map(({ days, label }) => (
          <section className="year-month" key={label}>
            <h2 className="year-month-label">{label}</h2>
            <div className="year-month-days" aria-hidden="true">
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
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
