import type { CSSProperties } from "react";
import chroma from "chroma-js";

type CalendarDay = {
  day: number;
  score?: number;
};

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

const days: (CalendarDay | null)[] = [
  null, null, { day: 1 }, { day: 2 }, { day: 3 }, { day: 4 }, { day: 5 },
  { day: 6 }, { day: 7 }, { day: 8 }, { day: 9 }, { day: 10 }, { day: 11 }, { day: 12 },
  { day: 13, score: 0 }, { day: 14 }, { day: 15 },
  { day: 16, score: 2.5 },
  { day: 17, score: 5 },
  { day: 18, score: 7.5 },
  { day: 19, score: 10 }, { day: 20 },
  { day: 21 }, { day: 22 }, { day: 23 }, { day: 24 }, { day: 25 }, { day: 26 },
  { day: 27 }, { day: 28 }, { day: 29 }, { day: 30 }, { day: 31 }, null, null,
];

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const scoreScale = chroma.scale(["#f17e7e", "#f4e7b9", "#407755"]).mode("lch");
const maxScore = 10;
const legendScores = [0, 2.5, 5, 7.5, maxScore];
const today = 15;

export default function MonthView() {
  return (
    <section className="view-panel" aria-labelledby="month-heading">
      <p className="period-label" id="month-heading">December 2026</p>

      <div className="month-layout">
        <section className="calendar-card" aria-label="December 2026 calendar">
          <div className="weekday-row" aria-hidden="true">
            {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
          </div>
          <div className="calendar-grid">
            {days.map((value, index) => {
              if (!value) return <span className="calendar-day empty" key={`empty-${index}`} />;

              const { day, score } = value;
              const hasScore = score !== undefined;
              const isToday = day === today;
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
                  aria-label={`December ${day}${score === undefined ? ", no score" : `, score ${score}`}`}
                >
                  <span className="day-number" aria-hidden="true">{day}</span>
                  {score !== undefined && <span className="day-score" aria-hidden="true">{score}</span>}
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
        <section className="placeholder entry-placeholder" aria-label="Daily entry placeholder">
          <p className="date-label">Today</p>
          <span>Daily entry placeholder</span>
          <small>Scores and the journal editor will live here.</small>
        </section>
      </div>
    </section>
  );
}
