import { useCallback, useMemo, type CSSProperties } from "react";
import PeriodNavigation from "../components/PeriodNavigation";
import { usePeriodCarousel } from "../components/PeriodCarousel";
import { buildCalendarDays } from "../dev";
import { formatDate, useRangeDays, type RangeDay } from "../range";
import { scoreColor } from "../scores";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

type YearMonth = {
  days: ReturnType<typeof buildCalendarDays>;
  date: Date;
  label: string;
};

const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short" });

function buildYearMonths(year: number, hasVault: boolean, rangeDays: RangeDay[] | null): YearMonth[] {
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
}

function YearGrid({
  months,
  onSelectMonth,
  year,
}: {
  months: YearMonth[];
  onSelectMonth: (date: Date) => void;
  year: number;
}) {
  return (
    <div className="year-grid">
      {months.map(({ date, days, label }) => (
        <button
          aria-label={`Open ${label} ${year} in month view`}
          className="year-month"
          key={label}
          onClick={() => onSelectMonth(date)}
          type="button"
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
  );
}

export default function YearView({
  date,
  hasVault,
  onGoToToday,
  onNavigateYear,
  onSelectMonth,
  vaultPath,
  scoreCategoryKeys,
}: {
  date: Date;
  hasVault: boolean;
  onGoToToday: () => void;
  onNavigateYear: (offset: number) => void;
  onSelectMonth: (date: Date) => void;
  vaultPath: string | null;
  scoreCategoryKeys: string[];
}) {
  const year = date.getFullYear();
  const goToPreviousYear = useCallback(() => onNavigateYear(-1), [onNavigateYear]);
  const goToNextYear = useCallback(() => onNavigateYear(1), [onNavigateYear]);
  const { emblaRef } = usePeriodCarousel(year, goToNextYear, goToPreviousYear);
  const rangeDays = useRangeDays(
    new Date(year, 0, 1),
    new Date(year, 11, 31),
    hasVault,
    vaultPath,
    scoreCategoryKeys,
  );
  const months = useMemo(
    () => buildYearMonths(year, hasVault, rangeDays),
    [hasVault, rangeDays, year],
  );
  const previousMonths = useMemo(
    () => buildYearMonths(year - 1, hasVault, null),
    [hasVault, year],
  );
  const nextMonths = useMemo(
    () => buildYearMonths(year + 1, hasVault, null),
    [hasVault, year],
  );

  return (
    <section className="view-panel" aria-labelledby="year-heading">
      <PeriodNavigation
        isCurrent={year === new Date().getFullYear()}
        label={year}
        labelId="year-heading"
        onToday={onGoToToday}
      />
      <div className="period-viewport" ref={emblaRef}>
        <div className="period-track embla__container">
          <YearGrid months={previousMonths} onSelectMonth={onSelectMonth} year={year - 1} />
          <YearGrid months={months} onSelectMonth={onSelectMonth} year={year} />
          <YearGrid months={nextMonths} onSelectMonth={onSelectMonth} year={year + 1} />
        </div>
      </div>
    </section>
  );
}
