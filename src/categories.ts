export type Category =
  | {
      key: string;
      name: string;
      description: string;
      type: "numeric";
      min: number;
      max: number;
      step: number;
      initialValue: number;
    }
  | {
      key: string;
      name: string;
      description: string;
      type: "boolean";
      initialValue: boolean;
    };

export const initialCategories: Category[] = [
  {
    key: "health",
    name: "Health",
    description: "Physical and mental wellbeing",
    type: "numeric",
    min: 0,
    max: 10,
    step: 1,
    initialValue: 7,
  },
  {
    key: "work",
    name: "Work",
    description: "How work is going",
    type: "numeric",
    min: 0,
    max: 10,
    step: 1,
    initialValue: 5,
  },
  {
    key: "called-family",
    name: "Called family",
    description: "Did you call family today?",
    type: "boolean",
    initialValue: true,
  },
];

export function numericValues(category: Extract<Category, { type: "numeric" }>): number[] {
  const decimals = (value: number) => {
    const text = String(value);
    const point = text.indexOf(".");
    return point === -1 ? 0 : text.length - point - 1;
  };
  const precision = Math.max(decimals(category.min), decimals(category.step));
  const count = Math.floor((category.max - category.min) / category.step + 1e-9);

  return Array.from({ length: count + 1 }, (_, index) =>
    Number((category.min + index * category.step).toFixed(precision)),
  );
}
