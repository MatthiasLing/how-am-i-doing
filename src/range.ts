import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export type RangeDay = {
  date: string;
  hasEntry: boolean;
  overall: number | null;
  error: string | null;
};

export function formatDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function useRangeDays(
  start: Date,
  end: Date,
  hasVault: boolean,
  vaultPath: string | null,
  categoryKeys: string[] = [],
) {
  const [rangeDays, setRangeDays] = useState<RangeDay[] | null>(null);
  const startKey = formatDate(start);
  const endKey = formatDate(end);

  useEffect(() => {
    if (!hasVault || !vaultPath) {
      setRangeDays(null);
      return;
    }

    let active = true;

    invoke<RangeDay[]>("load_range", {
      categoryKeys: categoryKeys.length > 0 ? categoryKeys : null,
      end: endKey,
      start: startKey,
      vaultPath,
    })
      .then((days) => active && setRangeDays(days))
      .catch(() => active && setRangeDays([]));

    return () => {
      active = false;
    };
  }, [categoryKeys, endKey, hasVault, startKey, vaultPath]);

  return rangeDays;
}
