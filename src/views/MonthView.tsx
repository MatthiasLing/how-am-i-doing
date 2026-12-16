import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Category } from "../categories";
import DailyEntryPanel from "../components/DailyEntryPanel";
import PeriodNavigation, { periodContentClassName, usePeriodNavigation, type PeriodDirection } from "../components/PeriodNavigation";
import { buildCalendarDays, devMaxScore } from "../dev";
import { formatDate, useRangeDays } from "../range";
import { scoreColor } from "../scores";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const legendScores = [0, 2.5, 5, 7.5, devMaxScore];
const today = new Date();
const monthFormatter = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

function CalendarPanel({
  date,
  days,
  isCurrentMonth,
  monthLabel,
  onSelectDate,
  selectedDate,
}: {
  date: Date;
  days: ReturnType<typeof buildCalendarDays>;
  isCurrentMonth: boolean;
  monthLabel: string;
  onSelectDate: (date: string) => void;
  selectedDate: string;
}) {
  return (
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
              onClick={() => onSelectDate(dateKey)}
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
  );
}

export default function MonthView({
  categories,
  date,
  hasVault,
  onGoToToday,
  onNavigateMonth,
  periodDirection,
  vaultPath,
  scoreCategoryKeys,
}: {
  categories: Category[];
  date: Date;
  hasVault: boolean;
  onGoToToday: () => void;
  onNavigateMonth: (offset: number) => void;
  periodDirection: PeriodDirection;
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
  const { dragOffset, isDragging, isSettling, ...periodNavigation } = usePeriodNavigation(goToNextMonth, goToPreviousMonth);
  const periodIndex = date.getFullYear() * 12 + date.getMonth();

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
  const previousDate = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  const nextDate = new Date(date.getFullYear(), date.getMonth() + 1, 1);
  const previousDays = useMemo(
    () => buildCalendarDays(previousDate, !hasVault),
    [hasVault, previousDate.getFullYear(), previousDate.getMonth()],
  );
  const nextDays = useMemo(
    () => buildCalendarDays(nextDate, !hasVault),
    [hasVault, nextDate.getFullYear(), nextDate.getMonth()],
  );
  const calendarPanel = useCallback((panelDate: Date, panelDays: ReturnType<typeof buildCalendarDays>) => (
    <CalendarPanel
      date={panelDate}
      days={panelDays}
      isCurrentMonth={today.getFullYear() === panelDate.getFullYear() && today.getMonth() === panelDate.getMonth()}
      monthLabel={monthFormatter.format(panelDate)}
      onSelectDate={setSelectedDate}
      selectedDate={selectedDate}
    />
  ), [selectedDate]);

  return (
    <section className="view-panel" aria-labelledby="month-heading">
      <PeriodNavigation
        isCurrent={isCurrentMonth}
        label={monthLabel}
        labelId="month-heading"
        onToday={onGoToToday}
      />

      <div className="month-layout">
        <div className="period-viewport" {...periodNavigation}>
          <div
            className={periodContentClassName(periodDirection, isDragging, isSettling, "period-track")}
            key={periodIndex}
            style={{ transform: `translateX(calc(-33.333333% + ${dragOffset}px))` }}
          >
            {calendarPanel(previousDate, previousDays)}
            {calendarPanel(date, days)}
            {calendarPanel(nextDate, nextDays)}
          </div>
        </div>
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
