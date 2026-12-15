export default function MonthView() {
  return (
    <section className="view-panel" aria-labelledby="month-heading">
      <div className="view-heading">
        <p className="period-label" id="month-heading">December 2026</p>
      </div>

      <div className="month-layout">
        <section className="placeholder" aria-label="Calendar placeholder">
          <span>Calendar placeholder</span>
          <small>The month calendar will live here.</small>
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
