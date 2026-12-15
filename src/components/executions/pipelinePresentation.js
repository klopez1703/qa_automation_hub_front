const timeZone = "America/Tegucigalpa";
const dateTime = new Intl.DateTimeFormat("es-HN", { timeZone, dateStyle: "short", timeStyle: "short" });
const day = new Intl.DateTimeFormat("es-HN", { timeZone, dateStyle: "short" });
const time = new Intl.DateTimeFormat("es-HN", { timeZone, timeStyle: "medium", hourCycle: "h23" });

export const resultLabels = {
  succeeded: ["Exitoso", "succeeded"],
  failed: ["Fallido", "failed"],
  partiallySucceeded: ["Éxito parcial", "running"],
  canceled: ["Cancelado", "canceled"],
  none: ["Completado", "canceled"],
};

const activeLabels = {
  queued: ["En cola", "queued"],
  inProgress: ["En ejecución", "running"],
  canceling: ["Cancelando", "queued"],
};

export function pipelineStatus({ state, result }) {
  return (state === "completed" ? resultLabels[result] : activeLabels[state]) ?? ["Sin datos", "canceled"];
}

export function formatPipelineDate(value) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? dateTime.format(timestamp) : "—";
}

export function formatPipelineTime(value) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? time.format(timestamp) : null;
}

export function formatPipelineDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const wholeSeconds = Math.round(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remaining = wholeSeconds % 60;
  if (minutes && remaining) return minutes + " min " + remaining + " s";
  return minutes ? minutes + " min" : wholeSeconds + " s";
}

export function getPipelineMetrics(runs, now = new Date()) {
  const today = day.format(now);
  const evaluated = runs.filter(({ state, result }) => state === "completed" &&
    ["succeeded", "failed", "partiallySucceeded"].includes(result));
  return {
    today: runs.filter(({ createdAt }) => {
      const timestamp = Date.parse(createdAt);
      return Number.isFinite(timestamp) && day.format(timestamp) === today;
    }).length,
    inProgress: runs.filter(({ state }) => state === "inProgress").length,
    successRate: evaluated.length
      ? Math.round(evaluated.filter(({ result }) => result === "succeeded").length * 100 / evaluated.length) + "%"
      : "—",
  };
}

export function normalizePipelineSearch(text) {
  return text.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

export function pipelineHttpsLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
