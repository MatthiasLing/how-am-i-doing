import type { Category } from "./categories";

export type CalendarDay = {
  day: number;
  score?: number;
  error?: string;
};

export const isDevMode = import.meta.env.DEV;
export const devMaxScore = 10;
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

function randomScore() {
  return Number((Math.random() * devMaxScore).toFixed(1));
}

export function buildCalendarDays(date: Date, showScores = isDevMode): (CalendarDay | null)[] {
  const firstWeekday = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

  return Array.from({ length: firstWeekday + daysInMonth }, (_, index) => {
    if (index < firstWeekday) return null;

    const day = index - firstWeekday + 1;
    const hasScore = showScores && Math.random() > 0.25;

    return {
      day,
      score: hasScore ? randomScore() : undefined,
    };
  });
}
