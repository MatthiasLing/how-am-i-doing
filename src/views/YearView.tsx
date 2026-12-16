import { buildCalendarDays } from "../dev";

const currentDate = new Date();
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short" });

export default function YearView() {
  const year = currentDate.getFullYear();
  const months = Array.from({ length: 12 }, (_, month) => {
    const firstOfMonth = new Date(year, month, 1);
    return {
      days: buildCalendarDays(firstOfMonth, false),
      label: monthLabel.format(firstOfMonth),
    };
  });

  return (
    <section className="view-panel" aria-labelledby="year-heading">
      <p className="period-label" id="year-heading">{year}</p>
      <div className="year-grid">
        {months.map(({ days, label }) => (
          <section className="year-month" key={label}>
            <h2 className="year-month-label">{label}</h2>
            <div className="year-month-days">
              {days.map((value, index) => (
                value ? (
                  <span className="year-day" key={value.day}>{value.day}</span>
                ) : (
                  <span className="year-day empty" key={`empty-${index}`} />
                )
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
