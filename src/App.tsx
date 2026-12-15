import { useState } from "react";
import SettingsDialog from "./components/SettingsDialog";
import MonthView from "./views/MonthView";
import YearView from "./views/YearView";

type View = "month" | "year";

export default function App() {
  const [view, setView] = useState<View>("month");

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>How am I doing?</h1>

        <div className="header-actions">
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
          <SettingsDialog />
        </div>
      </header>

      {view === "year" ? <YearView /> : <MonthView />}
    </main>
  );
}
