import { useCallback, useState, type ChangeEvent, type FormEvent, type MouseEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { Category } from "../categories";

type SettingsDialogProps = {
  categories: Category[];
  onAddCategory: (category: Category) => Promise<void>;
  onUpdateCategory: (category: Category) => Promise<void>;
  onChooseVault: () => void;
  onDisconnectVault: () => void;
  onScoreCategoryKeysChange: (keys: string[]) => void;
  storageError: string;
  scoreCategoryKeys: string[];
  vaultPath: string | null;
};

type InputType = "boolean" | "numeric";

type SettingsSection = "categories" | "storage";
type NumericInputValue = number | "";

const settingsSections: { id: SettingsSection; label: string }[] = [
  { id: "categories", label: "Categories" },
  { id: "storage", label: "Storage" },
];

function categoryKey(name: string, categories: Category[]) {
  const base =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "category";
  let key = base;
  let suffix = 2;

  while (categories.some((category) => category.key === key)) {
    key = `${base}-${suffix}`;
    suffix += 1;
  }

  return key;
}

function numericInputValue(event: ChangeEvent<HTMLInputElement>): NumericInputValue {
  return event.target.value === "" || Number.isNaN(event.target.valueAsNumber)
    ? ""
    : event.target.valueAsNumber;
}

export default function SettingsDialog({
  categories,
  onAddCategory,
  onUpdateCategory,
  onChooseVault,
  onDisconnectVault,
  onScoreCategoryKeysChange,
  storageError,
  scoreCategoryKeys,
  vaultPath,
}: SettingsDialogProps) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<SettingsSection>("categories");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [inputType, setInputType] = useState<InputType>("numeric");
  const [min, setMin] = useState<NumericInputValue>(0);
  const [max, setMax] = useState<NumericInputValue>(10);
  const [step, setStep] = useState<NumericInputValue>(1);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategoryKey, setEditingCategoryKey] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  const resetForm = useCallback(() => {
    setName("");
    setDescription("");
    setInputType("numeric");
    setMin(0);
    setMax(10);
    setStep(1);
    setError("");
  }, []);

  const openAddForm = useCallback(() => {
    resetForm();
    setEditingCategoryKey(null);
    setFormOpen(true);
  }, [resetForm]);

  const openEditForm = useCallback((category: Category) => {
    setEditingCategoryKey(category.key);
    setName(category.name);
    setDescription(category.description);
    setInputType(category.type);
    setMin(category.type === "numeric" ? category.min : 0);
    setMax(category.type === "numeric" ? category.max : 10);
    setStep(category.type === "numeric" ? category.step : 1);
    setError("");
    setFormOpen(true);
  }, []);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setEditingCategoryKey(null);
    resetForm();
  }, [resetForm]);

  const handleSectionChange = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const nextSection = event.currentTarget.dataset.section;
    if (nextSection === "categories" || nextSection === "storage") setSection(nextSection);
  }, []);
  const handleNameChange = useCallback((event: ChangeEvent<HTMLInputElement>) => setName(event.target.value), []);
  const handleDescriptionChange = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => setDescription(event.target.value), []);
  const handleInputTypeChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setInputType(event.target.value as InputType);
  }, []);
  const handleMinChange = useCallback((event: ChangeEvent<HTMLInputElement>) => setMin(numericInputValue(event)), []);
  const handleMaxChange = useCallback((event: ChangeEvent<HTMLInputElement>) => setMax(numericInputValue(event)), []);
  const handleStepChange = useCallback((event: ChangeEvent<HTMLInputElement>) => setStep(numericInputValue(event)), []);

  const handleSubmit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Name is required.");
      return;
    }

    const key = editingCategoryKey ?? categoryKey(trimmedName, categories);
    const trimmedDescription = description.trim();
    const existingCategory = categories.find((category) => category.key === editingCategoryKey);

    try {
      if (inputType === "boolean") {
        const nextCategory: Category = {
          key,
          name: trimmedName,
          description: trimmedDescription,
          type: "boolean",
          initialValue: existingCategory?.type === "boolean" ? existingCategory.initialValue : false,
        };
        await (editingCategoryKey ? onUpdateCategory(nextCategory) : onAddCategory(nextCategory));
      } else {
        const minValue = min === "" ? NaN : min;
        const maxValue = max === "" ? NaN : max;
        const stepValue = step === "" ? NaN : step;

        if (!Number.isFinite(minValue) || !Number.isFinite(maxValue)) {
          setError("Minimum and maximum must be numbers.");
          return;
        }
        if (minValue < 0) {
          setError("Minimum must be zero or greater.");
          return;
        }
        if (minValue > maxValue) {
          setError("Minimum must not be greater than maximum.");
          return;
        }
        if (!Number.isFinite(stepValue) || stepValue <= 0) {
          setError("Increment must be a positive number.");
          return;
        }

        const nextCategory: Category = {
          key,
          name: trimmedName,
          description: trimmedDescription,
          type: "numeric",
          min: minValue,
          max: maxValue,
          step: stepValue,
          initialValue: existingCategory?.type === "numeric" ? existingCategory.initialValue : minValue,
        };
        await (editingCategoryKey ? onUpdateCategory(nextCategory) : onAddCategory(nextCategory));
      }
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Could not save category.");
      return;
    }

    closeForm();
  }, [categories, closeForm, description, editingCategoryKey, inputType, max, min, name, onAddCategory, onUpdateCategory, step]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="settings-button" type="button" aria-label="Open settings" title="Settings">
          ⚙
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="settings-backdrop">
          <Dialog.Content className="settings-dialog">
            <div className="settings-dialog-header">
              <Dialog.Title className="settings-heading">Settings</Dialog.Title>
              <Dialog.Close asChild>
                <button className="settings-close-button" type="button" aria-label="Close settings">
                  ×
                </button>
              </Dialog.Close>
            </div>
            <div className="settings-dialog-layout">
              <nav className="settings-side-panel" aria-label="Settings sections">
                {settingsSections.map((item) => (
                  <button
                    aria-current={section === item.id ? "page" : undefined}
                    className={section === item.id ? "settings-nav-button active" : "settings-nav-button"}
                    key={item.id}
                    data-section={item.id}
                    onClick={handleSectionChange}
                    type="button"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>

              <div className="settings-content">
                {section === "categories" && (
                  <>
                    <Dialog.Description className="settings-description">
                      Configure the categories you track each day.
                    </Dialog.Description>

                    {formOpen && (
                    <form className="category-form" onSubmit={handleSubmit} noValidate>
                      <div className="category-form-heading">
                        <h3 className="settings-section-heading">{editingCategoryKey ? "Edit category" : "New category"}</h3>
                        <button className="settings-cancel-button" onClick={closeForm} type="button">Cancel</button>
                      </div>
                      <label className="settings-field">
                        <span>Name</span>
                        <input
                          onChange={handleNameChange}
                          placeholder="e.g. Sleep"
                          value={name}
                        />
                      </label>
                      <label className="settings-field">
                        <span>Description</span>
                        <textarea
                          onChange={handleDescriptionChange}
                          placeholder="What does this category track?"
                          rows={2}
                          value={description}
                        />
                      </label>

                      <fieldset className="input-type-fieldset">
                        <legend>Input</legend>
                        <div className="input-type-options">
                          <label className={inputType === "boolean" ? "input-type-option selected" : "input-type-option"}>
                            <input
                              checked={inputType === "boolean"}
                              name="input-type"
                              onChange={handleInputTypeChange}
                              type="radio"
                              value="boolean"
                            />
                            True / false
                          </label>
                          <label className={inputType === "numeric" ? "input-type-option selected" : "input-type-option"}>
                            <input
                              checked={inputType === "numeric"}
                              name="input-type"
                              onChange={handleInputTypeChange}
                              type="radio"
                              value="numeric"
                            />
                            Numeric
                          </label>
                        </div>
                      </fieldset>

                      {inputType === "numeric" && (
                        <div className="numeric-fields">
                          <label className="settings-field">
                            <span>Minimum</span>
                            <input
                              inputMode="decimal"
                              min="0"
                              onChange={handleMinChange}
                              type="number"
                              value={min}
                            />
                          </label>
                          <label className="settings-field">
                            <span>Maximum</span>
                            <input
                              inputMode="decimal"
                              min="0"
                              onChange={handleMaxChange}
                              type="number"
                              value={max}
                            />
                          </label>
                          <label className="settings-field">
                            <span>Increment</span>
                            <input
                              inputMode="decimal"
                              min="0"
                              onChange={handleStepChange}
                              type="number"
                              value={step}
                            />
                          </label>
                        </div>
                      )}

                      {error && <p className="settings-error" role="alert">{error}</p>}

                      <button className="settings-submit-button" type="submit">
                        {editingCategoryKey ? "Save category" : "Add category"}
                      </button>
                    </form>
                    )}

                    <section className="settings-categories" aria-label="Configured categories">
                      <div className="category-list-heading">
                        <h3 className="settings-section-heading">Categories</h3>
                        <div className="category-list-actions">
                          <button
                            aria-expanded={filterOpen}
                            className="settings-filter-button"
                            onClick={() => setFilterOpen((open) => !open)}
                            type="button"
                          >
                            Filter
                          </button>
                          {!formOpen && (
                            <button className="settings-add-button" onClick={openAddForm} type="button">Add category</button>
                          )}
                        </div>
                      </div>
                      {filterOpen && (
                        <div className="settings-filter-menu" aria-label="Score categories">
                          {categories.filter((category) => category.type === "numeric").map((category) => (
                            <label className="settings-filter-option" key={category.key}>
                              <input
                                checked={scoreCategoryKeys.length === 0 || scoreCategoryKeys.includes(category.key)}
                                onChange={() => {
                                  const nextKeys = scoreCategoryKeys.length === 0
                                    ? categories
                                      .filter((item) => item.type === "numeric" && item.key !== category.key)
                                      .map((item) => item.key)
                                    : scoreCategoryKeys.includes(category.key)
                                      ? scoreCategoryKeys.filter((key) => key !== category.key)
                                      : [...scoreCategoryKeys, category.key];
                                  onScoreCategoryKeysChange(nextKeys);
                                }}
                                type="checkbox"
                              />
                              {category.name}
                            </label>
                          ))}
                        </div>
                      )}
                      <ul className="settings-category-list">
                        {categories.map((category) => (
                          <li className="settings-category-item" key={category.key}>
                            <div>
                              <strong>{category.name}</strong>
                              {category.description && <span>{category.description}</span>}
                            </div>
                            <div className="settings-category-meta">
                              {category.type === "numeric" && (
                                !(scoreCategoryKeys.length === 0 || scoreCategoryKeys.includes(category.key)) && (
                                  <svg
                                    aria-label={`${category.name} hidden from scores`}
                                    className="score-category-hidden"
                                    role="img"
                                    viewBox="0 0 24 24"
                                  >
                                    <title>{`${category.name} hidden from scores`}</title>
                                    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
                                    <circle cx="12" cy="12" r="2.5" />
                                    <path d="m3 3 18 18" />
                                  </svg>
                                )
                              )}
                              <button
                                aria-label={`Edit ${category.name}`}
                                className="settings-edit-button"
                                onClick={() => openEditForm(category)}
                                title={`Edit ${category.name}`}
                                type="button"
                              >
                                ✎
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </>
                )}
                {section === "storage" && (
                  <section className="settings-storage" aria-labelledby="storage-heading">
                    <Dialog.Description className="settings-description">
                      Choose the folder where your config.json and journal entries are saved.
                    </Dialog.Description>
                    <h3 className="settings-section-heading" id="storage-heading">Vault folder</h3>
                    <div className="storage-path-selector">
                      <p className="storage-path">{vaultPath ?? "No vault configured"}</p>
                      {vaultPath && (
                        <button
                          aria-label="Disconnect vault"
                          className="storage-path-clear"
                          onClick={onDisconnectVault}
                          title="Disconnect vault"
                          type="button"
                        >
                          ×
                        </button>
                      )}
                    </div>
                    {storageError && <p className="settings-error" role="alert">{storageError}</p>}
                    <button className="settings-submit-button" onClick={onChooseVault} type="button">
                      Change folder
                    </button>
                  </section>
                )}
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
