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

export type StoredConfig = {
  schemaVersion: number;
  categories: StoredCategory[];
  tags: string[];
};

type StoredCategory = {
  key: string;
  displayName: string;
  description?: string;
  type: "numeric" | "boolean";
  range?: [number, number];
  step?: number;
};

export function categoriesFromConfig(config: StoredConfig): Category[] {
  return config.categories.map((category) => {
    if (category.type === "boolean") {
      return {
        key: category.key,
        name: category.displayName,
        description: category.description ?? "",
        type: "boolean",
        initialValue: false,
      };
    }

    const [min, max] = category.range ?? [0, 10];
    return {
      key: category.key,
      name: category.displayName,
      description: category.description ?? "",
      type: "numeric",
      min,
      max,
      step: category.step ?? 1,
      initialValue: min,
    };
  });
}

export function configFromCategories(categories: Category[], base: StoredConfig): StoredConfig {
  return {
    ...base,
    categories: categories.map((category) =>
      category.type === "boolean"
        ? {
            key: category.key,
            displayName: category.name,
            description: category.description,
            type: "boolean",
          }
        : {
            key: category.key,
            displayName: category.name,
            description: category.description,
            type: "numeric",
            range: [category.min, category.max],
            step: category.step,
          },
    ),
  };
}
