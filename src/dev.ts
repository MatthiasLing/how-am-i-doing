import { useCallback, useMemo, useState } from "react";

export type CalendarDay = {
  day: number;
  score?: number;
};

export type DevCategory =
  | { key: string; label: string; type: "numeric"; initialValue: number }
  | { key: string; label: string; type: "boolean"; initialValue: boolean };

export type CategoryValue = number | boolean;
export type CategoryEntryState = {
  value: CategoryValue;
  onChange: (value: CategoryValue) => void;
};

export const isDevMode = import.meta.env.DEV;
export const devMaxScore = 10;
export const devCategories: DevCategory[] = [
  { key: "health", label: "Health", type: "numeric", initialValue: 7 },
  { key: "work", label: "Work", type: "numeric", initialValue: 5 },
  { key: "called-family", label: "Called family", type: "boolean", initialValue: true },
];
export const numericScores = Array.from({ length: devMaxScore + 1 }, (_, score) => score);

function randomScore() {
  return Number((Math.random() * devMaxScore).toFixed(1));
}

export function buildCalendarDays(date: Date): (CalendarDay | null)[] {
  const firstWeekday = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

  return Array.from({ length: firstWeekday + daysInMonth }, (_, index) => {
    if (index < firstWeekday) return null;

    const day = index - firstWeekday + 1;
    const hasScore = isDevMode && Math.random() > 0.25;

    return {
      day,
      score: hasScore ? randomScore() : undefined,
    };
  });
}

export function useDevCategoryEntries(categories: DevCategory[]) {
  const [values, setValues] = useState<Record<string, CategoryValue>>(
    () => Object.fromEntries(categories.map((category) => [category.key, category.initialValue])),
  );
  const setCategoryValue = useCallback((key: string, value: CategoryValue) => {
    setValues((current) => ({ ...current, [key]: value }));
  }, []);

  return useMemo<Record<string, CategoryEntryState>>(
    () => Object.fromEntries(
      categories.map((category) => [
        category.key,
        {
          value: values[category.key] ?? category.initialValue,
          onChange: (value: CategoryValue) => setCategoryValue(category.key, value),
        },
      ]),
    ),
    [categories, setCategoryValue, values],
  );
}
