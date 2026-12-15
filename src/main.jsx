import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

function App() {
  return (
    <main className="app-shell">
      <p className="eyebrow">Daily check-in</p>
      <h1>How am I doing?</h1>
      <p className="intro">A calm place to notice how today feels.</p>

      <section className="entry-card" aria-labelledby="entry-heading">
        <div>
          <p className="date-label">Today</p>
          <h2 id="entry-heading">Start your daily entry</h2>
        </div>
        <button type="button">New entry</button>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
