// Chart colours validated for the dark surface (#111113) with the dataviz palette validator:
// lightness band, chroma, colour-blind (CVD) separation and contrast all pass.
export const CHART = {
  revenue: "#24b978",
  expense: "#c9363f",
  profit: "#4c9aff",
  grid: "rgba(255,255,255,0.06)",
  axis: "#5d5f6a",
  text: "#8b8d98",
};

/** Categorical slots, assigned in this fixed order (never cycled). Max 6; fold the rest into "Other". */
export const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23"];
export const OTHER = "#6b6d78";
