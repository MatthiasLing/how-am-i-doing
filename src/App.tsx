import { useState } from "react";
import MonthView from "./views/MonthView";
import YearView from "./views/YearView";

export default function App() {
  const [view, setView] = useState<"month" | "year">("month");

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>How am I doing?</h1>

        <nav className="view-switcher" aria-label="Choose a view">
          <button
            className={view === "year" ? "view-button active" : "view-button"}
            onClick={() => setView("year")}
            type="button"
          >
            Year
          </button>
          <button
            className={view === "month" ? "view-button active" : "view-button"}
            onClick={() => setView("month")}
            type="button"
          >
            Month
          </button>
        </nav>
      </header>

      {view === "year" ? <YearView /> : <MonthView />}
    </main>
  );
}
