import { useCallback, useState, type ChangeEvent, type FormEvent, type MouseEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { Category } from "../categories";

type SettingsDialogProps = {
  categories: Category[];
  onAddCategory: (category: Category) => Promise<void>;
  onChooseVault: () => void;
  onDisconnectVault: () => void;
  storageError: string;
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

function describeInput(category: Category) {
  if (category.type === "boolean") return "True / false";
  return `${category.min} to ${category.max}, increment ${category.step}`;
}

function numericInputValue(event: ChangeEvent<HTMLInputElement>): NumericInputValue {
  return event.target.value === "" || Number.isNaN(event.target.valueAsNumber)
    ? ""
    : event.target.valueAsNumber;
}

export default function SettingsDialog({
  categories,
  onAddCategory,
  onChooseVault,
  onDisconnectVault,
  storageError,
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

  const resetForm = useCallback(() => {
    setName("");
    setDescription("");
    setInputType("numeric");
    setMin(0);
    setMax(10);
    setStep(1);
    setError("");
  }, []);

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

    const key = categoryKey(trimmedName, categories);
    const trimmedDescription = description.trim();

    try {
      if (inputType === "boolean") {
        await onAddCategory({
          key,
          name: trimmedName,
          description: trimmedDescription,
          type: "boolean",
          initialValue: false,
        });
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

        await onAddCategory({
          key,
          name: trimmedName,
          description: trimmedDescription,
          type: "numeric",
          min: minValue,
          max: maxValue,
          step: stepValue,
          initialValue: minValue,
        });
      }
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Could not save category.");
      return;
    }

    resetForm();
  }, [categories, description, inputType, max, min, name, onAddCategory, resetForm, step]);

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

                    <form className="category-form" onSubmit={handleSubmit} noValidate>
                      <h3 className="settings-section-heading">New category</h3>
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

                      <button className="settings-submit-button" type="submit">Add category</button>
                    </form>

                    <section className="settings-categories" aria-label="Configured categories">
                      <h3 className="settings-section-heading">Categories</h3>
                      <ul className="settings-category-list">
                        {categories.map((category) => (
                          <li className="settings-category-item" key={category.key}>
                            <div>
                              <strong>{category.name}</strong>
                              {category.description && <span>{category.description}</span>}
                            </div>
                            <small>{describeInput(category)}</small>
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
