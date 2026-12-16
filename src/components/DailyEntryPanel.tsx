import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { invoke } from "@tauri-apps/api/core";
import chroma from "chroma-js";
import matter from "gray-matter";
import { numericValues, type Category } from "../categories";
import JournalEditor, { type JournalEditorHandle } from "./JournalEditor";

type ScoreStyle = CSSProperties & {
  "--score-color"?: string;
};

type CategoryValue = number | boolean | undefined;
type CategoryEntryState = {
  value: CategoryValue;
  onChange: (value: CategoryValue) => void;
};

type LoadedDay = {
  data: {
    scores: Record<string, boolean | number | null>;
  };
  body: string;
};
type LoadError = { error: string };

const scoreColors = ["#f17e7e", "#f4e7b9", "#407755"];
const scoreScale = chroma.scale(scoreColors).mode("lch");
const showDevData = import.meta.env.DEV;

function formatDateLabel(date: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function overallScore(
  categories: Category[],
  values: Record<string, CategoryValue>,
  scoreCategoryKeys: string[],
) {
  const selectedKeys = scoreCategoryKeys.length > 0 ? new Set(scoreCategoryKeys) : null;
  const numericValues = categories
    .filter((category) => category.type === "numeric")
    .filter((category) => !selectedKeys || selectedKeys.has(category.key))
    .map((category) => values[category.key])
    .filter((value): value is number => typeof value === "number");

  return numericValues.length > 0
    ? numericValues.reduce((sum, value) => sum + value, 0) / numericValues.length
    : null;
}

function CategoryEntry({
  category,
  entry,
}: {
  category: Category;
  entry: CategoryEntryState;
}) {
  const { value, onChange } = entry;
  const values = useMemo(
    () => category.type === "numeric" ? numericValues(category) : [],
    [category],
  );

  return (
    <div className="category-entry">
      <div className="category-heading">
        <div>
          <span>{category.name}</span>
          {category.description && <p className="category-description">{category.description}</p>}
        </div>
        <output>
          {value === undefined ? "—" : category.type === "numeric" ? value : value ? "Yes" : "No"}
        </output>
      </div>

      {category.type === "numeric" ? (
        <div className="score-options" aria-label={`${category.name} score`} role="radiogroup">
          {values.map((score) => {
            const progress = category.max === category.min
              ? 0
              : (score - category.min) / (category.max - category.min);

            return (
              <button
                aria-checked={value === score}
                aria-label={`${category.name}, score ${score}`}
                className={value === score ? "score-option selected" : "score-option"}
                key={score}
                onClick={() => onChange(value === score ? undefined : score)}
                role="radio"
                style={{ "--score-color": scoreScale(progress).hex() } as ScoreStyle}
                type="button"
              >
                {score}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="boolean-options" aria-label={category.name} role="radiogroup">
          {[true, false].map((selectedValue) => (
            <button
              aria-checked={value === selectedValue}
              className={value === selectedValue ? "boolean-option selected" : "boolean-option"}
              key={String(selectedValue)}
              onClick={() => onChange(value === selectedValue ? undefined : selectedValue)}
              role="radio"
              type="button"
            >
              {selectedValue ? "Yes" : "No"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function useCategoryEntries(
  categories: Category[],
  loadedValues?: Record<string, boolean | number | null>,
  onChange?: () => void,
) {
  const [values, setValues] = useState<Record<string, CategoryValue>>(
    () => Object.fromEntries(categories.map((category) => [category.key, undefined])),
  );
  useEffect(() => {
    setValues(Object.fromEntries(
      categories.map((category) => [
        category.key,
        loadedValues?.[category.key] ?? undefined,
      ]),
    ));
  }, [categories, loadedValues]);
  const setCategoryValue = useCallback((key: string, value: CategoryValue) => {
    onChange?.();
    setValues((current) => ({ ...current, [key]: value }));
  }, [onChange]);

  return useMemo<Record<string, CategoryEntryState>>(
    () => Object.fromEntries(
      categories.map((category) => [
        category.key,
        {
          value: values[category.key],
          onChange: (value: CategoryValue) => setCategoryValue(category.key, value),
        },
      ]),
    ),
    [categories, setCategoryValue, values],
  );
}

export default function DailyEntryPanel({
  categories,
  date,
  hasVault,
  vaultPath,
  onScoreChange,
  scoreCategoryKeys,
}: {
  categories: Category[];
  date: string;
  hasVault: boolean;
  vaultPath: string | null;
  onScoreChange?: (score: number | null) => void;
  scoreCategoryKeys: string[];
}) {
  const [loadedEntry, setLoadedEntry] = useState<LoadedDay | null | LoadError | undefined>(undefined);
  const [dirty, setDirty] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const journalBody = useRef("");
  const editorRef = useRef<JournalEditorHandle>(null);
  const markDirty = useCallback(() => setDirty(true), []);
  const updateJournal = useCallback((body: string) => {
    journalBody.current = body;
    markDirty();
  }, [markDirty]);
  const loadedScores = loadedEntry && "data" in loadedEntry ? loadedEntry.data.scores : undefined;
  const entries = useCategoryEntries(categories, loadedScores, markDirty);

  useEffect(() => {
    journalBody.current = loadedEntry && "data" in loadedEntry ? loadedEntry.body : "";
  }, [loadedEntry]);

  useEffect(() => {
    onScoreChange?.(
      overallScore(
        categories,
        Object.fromEntries(Object.entries(entries).map(([key, entry]) => [key, entry.value])),
        scoreCategoryKeys,
      ),
    );
  }, [categories, entries, onScoreChange, scoreCategoryKeys]);

  useEffect(() => {
    if (!hasVault || !vaultPath) {
      setLoadedEntry(undefined);
      return;
    }

    let active = true;
    invoke<LoadedDay | null>("load_day", { date, vaultPath })
      .then((entry) => active && setLoadedEntry(entry))
      .catch((error: unknown) => active && setLoadedEntry({ error: String(error) }));

    return () => {
      active = false;
    };
  }, [date, hasVault, vaultPath]);

  const saveEntry = useCallback(async (body: string) => {
    if (!hasVault || !vaultPath || loadedEntry === undefined || (loadedEntry && "error" in loadedEntry)) {
      return;
    }

    const scores = Object.fromEntries(
      categories.map((category) => [category.key, entries[category.key].value ?? null]),
    );
    const source = matter.stringify(body, {
      schemaVersion: 0,
      date,
      scores,
    });

    try {
      await invoke("save_day", { date, source, vaultPath });
      setSaveError("");
    } catch (error: unknown) {
      setSaveError(String(error));
    }
  }, [categories, date, entries, hasVault, loadedEntry, vaultPath]);

  const saveEntryRef = useRef(saveEntry);
  useEffect(() => {
    saveEntryRef.current = saveEntry;
  }, [saveEntry]);

  useEffect(() => () => {
    if (!dirty) return;
    if (editorRef.current) editorRef.current.save();
    else void saveEntryRef.current(journalBody.current);
  }, [dirty]);

  useEffect(() => {
    if (!dirty || !hasVault || !vaultPath || loadedEntry === undefined || (loadedEntry && "error" in loadedEntry)) {
      return;
    }

    const timeout = window.setTimeout(() => {
      void saveEntry(journalBody.current);
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [dirty, hasVault, loadedEntry, saveEntry, vaultPath]);

  const dateLabel = formatDateLabel(date);

  const saveJournal = useCallback((body: string) => {
    journalBody.current = body;
    markDirty();
    void saveEntry(body);
  }, [markDirty, saveEntry]);

  const closeEditor = useCallback(() => {
    editorRef.current?.save();
    setEditorOpen(false);
  }, []);

  if (hasVault && loadedEntry === undefined) {
    return (
      <section className="placeholder entry-placeholder" aria-label="Daily entry placeholder">
        <p className="date-label">{dateLabel}</p>
        <span>Loading entry…</span>
      </section>
    );
  }

  if (hasVault && loadedEntry && "error" in loadedEntry) {
    return (
      <section className="placeholder entry-placeholder" aria-label="Daily entry error">
        <p className="date-label">{dateLabel}</p>
        <span>Entry could not be read</span>
        <small>{loadedEntry.error}</small>
      </section>
    );
  }

  if (!showDevData && !hasVault) {
    return (
      <section className="placeholder entry-placeholder" aria-label="Daily entry placeholder">
        <p className="date-label">{dateLabel}</p>
        <span>Daily entry placeholder</span>
        <small>Scores and the journal editor will live here.</small>
      </section>
    );
  }

  return (
    <section className="entry-panel" aria-label="Daily entry">
      <p className="date-label">{dateLabel}</p>
      <div className="category-list">
        {categories.map((category) => (
          <CategoryEntry
            category={category}
            entry={entries[category.key]}
            key={category.key}
          />
        ))}
      </div>
      <div className="journal-heading">
        <h2>Journal</h2>
        <Dialog.Root
          open={editorOpen}
          onOpenChange={(open) => {
            if (!open) closeEditor();
            else {
              editorRef.current?.save();
              setEditorOpen(true);
            }
          }}
        >
          <Dialog.Trigger asChild>
            <button className="journal-expand-button" type="button">Expand</button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="journal-backdrop">
              <Dialog.Content className="journal-dialog">
                <div className="journal-dialog-header">
                  <Dialog.Title className="settings-heading">Journal</Dialog.Title>
                  <Dialog.Close asChild>
                    <button className="settings-close-button" type="button" aria-label="Close journal">×</button>
                  </Dialog.Close>
                </div>
                <JournalEditor
                  initialValue={journalBody.current}
                  onChange={updateJournal}
                  onSave={saveJournal}
                  ref={editorRef}
                />
              </Dialog.Content>
            </Dialog.Overlay>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      {!editorOpen && (
        <JournalEditor
          initialValue={journalBody.current}
          onChange={updateJournal}
          onSave={saveJournal}
          ref={editorRef}
        />
      )}
      {saveError && <small role="alert">Could not save entry: {saveError}</small>}
    </section>
  );
}
