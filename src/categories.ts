export type Category =
  | {
      key: string;
      name: string;
      description: string;
      type: "numeric";
      min: number;
      max: number;
      step: number;
      initialValue?: number;
    }
  | {
      key: string;
      name: string;
      description: string;
      type: "boolean";
      initialValue?: boolean;
    };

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
