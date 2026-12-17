import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import SettingsDialog from "./components/SettingsDialog";
import StorageSetup from "./components/StorageSetup";
import { categoriesFromConfig, configFromCategories, type Category, type StoredConfig } from "./categories";
import { initialCategories } from "./dev";
import MonthView from "./views/MonthView";
import YearView from "./views/YearView";

type View = "month" | "year";
export default function App() {
  const [view, setView] = useState<View>("month");
  const [monthDate, setMonthDate] = useState(() => new Date());
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [scoreCategoryKeys, setScoreCategoryKeys] = useState<string[]>([]);
  const [config, setConfig] = useState<StoredConfig | null>(null);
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

  useEffect(() => {
    if (!vaultPath) {
      setConfig(null);
      return;
    }

    invoke<StoredConfig>("load_config", { vaultPath })
      .then((loadedConfig) => {
        setStorageError("");
        setConfig(loadedConfig);
        const loadedCategories = categoriesFromConfig(loadedConfig);
        setCategories(loadedCategories);
        invoke<string[]>("get_score_category_keys", { vaultPath })
          .then((keys) => setScoreCategoryKeys(keys.filter((key) =>
            loadedCategories.some((category) => category.key === key && category.type === "numeric"),
          )))
          .catch(() => setScoreCategoryKeys([]));
      })
      .catch((error: unknown) => setStorageError(String(error)));
  }, [vaultPath]);

  const updateScoreCategoryKeys = useCallback(async (keys: string[]) => {
    if (!vaultPath) return;
    setScoreCategoryKeys(keys);
    try {
      await invoke("set_score_category_keys", { categoryKeys: keys, vaultPath });
    } catch (error) {
      setStorageError(String(error));
    }
  }, [vaultPath]);

  const addCategory = useCallback(async (category: Category) => {
    if (!config || !vaultPath) throw new Error("The current vault config could not be loaded.");

    const nextConfig = configFromCategories([...categories, category], config);
    await invoke("save_config", { config: nextConfig, vaultPath });
    setConfig(nextConfig);
    setCategories(categoriesFromConfig(nextConfig));
  }, [categories, config, vaultPath]);

  const updateCategory = useCallback(async (category: Category) => {
    if (!config || !vaultPath) throw new Error("The current vault config could not be loaded.");

    const nextConfig = configFromCategories(
      categories.map((current) => current.key === category.key ? category : current),
      config,
    );
    await invoke("save_config", { config: nextConfig, vaultPath });
    setConfig(nextConfig);
    setCategories(categoriesFromConfig(nextConfig));
  }, [categories, config, vaultPath]);

  const deleteCategory = useCallback(async (key: string) => {
    if (!config || !vaultPath) throw new Error("The current vault config could not be loaded.");

    const nextConfig = configFromCategories(
      categories.filter((category) => category.key !== key),
      config,
    );
    await invoke("save_config", { config: nextConfig, vaultPath });
    const nextScoreCategoryKeys = scoreCategoryKeys.filter((categoryKey) => categoryKey !== key);
    if (nextScoreCategoryKeys.length !== scoreCategoryKeys.length) {
      await invoke("set_score_category_keys", { categoryKeys: nextScoreCategoryKeys, vaultPath });
    }
    setConfig(nextConfig);
    setCategories(categoriesFromConfig(nextConfig));
    setScoreCategoryKeys(nextScoreCategoryKeys);
  }, [categories, config, scoreCategoryKeys, vaultPath]);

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

  const createVault = useCallback(async () => {
    setStorageError("");
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Choose parent folder for new vault",
      });
      if (typeof selected !== "string") return;

      const defaultConfig: StoredConfig = {
        schemaVersion: 0,
        categories: [],
        tags: [],
      };
      const savedPath = await invoke<string>("create_vault", {
        config: defaultConfig,
        vaultPath: selected,
      });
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

  const navigateMonth = useCallback((offset: number) => {
    setMonthDate((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }, []);

  const navigateYear = useCallback((offset: number) => {
    setMonthDate((current) => new Date(current.getFullYear() + offset, current.getMonth(), 1));
  }, []);

  const selectMonth = useCallback((date: Date) => {
    setMonthDate(date);
    setView("month");
  }, []);

  const goToToday = useCallback(() => {
    setMonthDate(new Date());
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
              onAddCategory={addCategory}
              onCreateVault={createVault}
              onChooseVault={chooseVault}
              onDeleteCategory={deleteCategory}
              onDisconnectVault={disconnectVault}
              onUpdateCategory={updateCategory}
              onScoreCategoryKeysChange={updateScoreCategoryKeys}
              storageError={storageError}
              scoreCategoryKeys={scoreCategoryKeys}
              vaultPath={vaultPath}
            />
          </div>
        )}
      </header>

      {showStorageSetup ? (
        <StorageSetup
          error={storageError}
          onCreateVault={createVault}
          onChooseVault={chooseVault}
          onDismiss={() => setStoragePromptDismissed(true)}
        />
      ) : view === "year" ? (
        <YearView
          date={monthDate}
          hasVault={vaultPath !== null}
          onGoToToday={goToToday}
          onNavigateYear={navigateYear}
          onSelectMonth={selectMonth}
          scoreCategoryKeys={scoreCategoryKeys}
          vaultPath={vaultPath}
        />
      ) : (
        <MonthView
          categories={categories}
          date={monthDate}
          hasVault={vaultPath !== null}
          onGoToToday={goToToday}
          onNavigateMonth={navigateMonth}
          scoreCategoryKeys={scoreCategoryKeys}
          vaultPath={vaultPath}
        />
      )}
    </main>
  );
}
