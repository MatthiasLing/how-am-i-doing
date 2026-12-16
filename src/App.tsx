import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import SettingsDialog from "./components/SettingsDialog";
import StorageSetup from "./components/StorageSetup";
import type { Category } from "./categories";
import { initialCategories } from "./dev";
import MonthView from "./views/MonthView";
import YearView from "./views/YearView";

type View = "month" | "year";

export default function App() {
  const [view, setView] = useState<View>("month");
  const [monthDate, setMonthDate] = useState(() => new Date());
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [vaultPath, setVaultPath] = useState<string | null>();
  const [storageError, setStorageError] = useState("");
  const [storagePromptDismissed, setStoragePromptDismissed] = useState(false);

  useEffect(() => {
    invoke<string | null>("get_vault_path")
      .then(setVaultPath)
      .catch((error: unknown) => {
        setStorageError(String(error));
        setVaultPath(null);
      });
  }, []);

  const chooseVault = useCallback(async () => {
    setStorageError("");
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Choose vault folder",
      });
      if (typeof selected !== "string") return;

      const savedPath = await invoke<string>("set_vault_path", { vaultPath: selected });
      setVaultPath(savedPath);
    } catch (error) {
      setStorageError(String(error));
    }
  }, []);

  const disconnectVault = useCallback(async () => {
    setStorageError("");
    try {
      await invoke("clear_vault_path");
      setVaultPath(null);
      setStoragePromptDismissed(true);
    } catch (error) {
      setStorageError(String(error));
    }
  }, []);

  if (vaultPath === undefined) {
    return <main className="app-shell"><section className="storage-setup"><p>Loading storage…</p></section></main>;
  }

  const showStorageSetup = vaultPath === null && !storagePromptDismissed;

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>How am I doing?</h1>

        {!showStorageSetup && (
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
            <SettingsDialog
              categories={categories}
              onAddCategory={(category) => setCategories((current) => [...current, category])}
              onChooseVault={chooseVault}
              onDisconnectVault={disconnectVault}
              storageError={storageError}
              vaultPath={vaultPath}
            />
          </div>
        )}
      </header>

      {showStorageSetup ? (
        <StorageSetup
          error={storageError}
          onChooseVault={chooseVault}
          onDismiss={() => setStoragePromptDismissed(true)}
        />
      ) : view === "year" ? (
        <YearView
          hasVault={vaultPath !== null}
          onSelectMonth={(date) => {
            setMonthDate(date);
            setView("month");
          }}
          vaultPath={vaultPath}
        />
      ) : (
        <MonthView
          categories={categories}
          date={monthDate}
          hasVault={vaultPath !== null}
          vaultPath={vaultPath}
        />
      )}
    </main>
  );
}
