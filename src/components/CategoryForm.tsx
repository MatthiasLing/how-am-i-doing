import { useCallback, useState, type ChangeEvent, type FormEvent } from "react";
import type { Category } from "../categories";

type CategoryFormProps = {
  categories: Category[];
  category?: Category;
  onCancel: () => void;
  onSubmit: (category: Category) => Promise<void>;
};

type InputType = "boolean" | "numeric";
type NumericInputValue = number | "";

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

export default function CategoryForm({ categories, category, onCancel, onSubmit }: CategoryFormProps) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [inputType, setInputType] = useState<InputType>(category?.type ?? "numeric");
  const [min, setMin] = useState<NumericInputValue>(category?.type === "numeric" ? category.min : 0);
  const [max, setMax] = useState<NumericInputValue>(category?.type === "numeric" ? category.max : 10);
  const [step, setStep] = useState<NumericInputValue>(category?.type === "numeric" ? category.step : 1);
  const [error, setError] = useState("");

  const handleSubmit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Name is required.");
      return;
    }

    const key = category?.key ?? categoryKey(trimmedName, categories);
    const trimmedDescription = description.trim();

    try {
      if (inputType === "boolean") {
        await onSubmit({
          key,
          name: trimmedName,
          description: trimmedDescription,
          type: "boolean",
          initialValue: category?.type === "boolean" ? category.initialValue : false,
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

        await onSubmit({
          key,
          name: trimmedName,
          description: trimmedDescription,
          type: "numeric",
          min: minValue,
          max: maxValue,
          step: stepValue,
          initialValue: category?.type === "numeric" ? category.initialValue : minValue,
        });
      }
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Could not save category.");
      return;
    }

    onCancel();
  }, [categories, category, description, inputType, max, min, name, onCancel, onSubmit, step]);

  return (
    <form className="category-form" onSubmit={handleSubmit} noValidate>
      <div className="category-form-heading">
        <h3 className="settings-section-heading">{category ? "Edit category" : "New category"}</h3>
        <button className="settings-cancel-button" onClick={onCancel} type="button">Cancel</button>
      </div>
      <label className="settings-field">
        <span>Name</span>
        <input onChange={(event) => setName(event.target.value)} placeholder="e.g. Sleep" value={name} />
      </label>
      <label className="settings-field">
        <span>Description</span>
        <textarea
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What does this category track?"
          rows={2}
          value={description}
        />
      </label>

      <fieldset className="input-type-fieldset">
        <legend>Input</legend>
        <div className="input-type-options">
          <label className={inputType === "boolean" ? "input-type-option selected" : "input-type-option"}>
            <input checked={inputType === "boolean"} name="input-type" onChange={() => setInputType("boolean")} type="radio" value="boolean" />
            True / false
          </label>
          <label className={inputType === "numeric" ? "input-type-option selected" : "input-type-option"}>
            <input checked={inputType === "numeric"} name="input-type" onChange={() => setInputType("numeric")} type="radio" value="numeric" />
            Numeric
          </label>
        </div>
      </fieldset>

      {inputType === "numeric" && (
        <div className="numeric-fields">
          <label className="settings-field">
            <span>Minimum</span>
            <input inputMode="decimal" min="0" onChange={(event) => setMin(numericInputValue(event))} type="number" value={min} />
          </label>
          <label className="settings-field">
            <span>Maximum</span>
            <input inputMode="decimal" min="0" onChange={(event) => setMax(numericInputValue(event))} type="number" value={max} />
          </label>
          <label className="settings-field">
            <span>Increment</span>
            <input inputMode="decimal" min="0" onChange={(event) => setStep(numericInputValue(event))} type="number" value={step} />
          </label>
        </div>
      )}

      {error && <p className="settings-error" role="alert">{error}</p>}

      <button className="settings-submit-button" type="submit">
        {category ? "Save category" : "Add category"}
      </button>
    </form>
  );
}
