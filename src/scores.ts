import chroma from "chroma-js";
import { devMaxScore } from "./dev";

const scoreScale = chroma.scale(["#f17e7e", "#f4e7b9", "#407755"]).mode("lch");

export function scoreColor(score: number) {
  return scoreScale(score / devMaxScore).hex();
}

export function formatScore(score: number) {
  return score.toFixed(2);
}
