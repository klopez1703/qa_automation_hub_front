// @ts-check
import { api } from "./client";

const base = "/qa-hub";
export const PIPELINE_PERMISSION = "PRUEBAS_EJECUTAR";
export const RUN_LIMIT = 20;

/** @param {unknown} data */
function isObject(data) {
  return data !== null && typeof data === "object" && !Array.isArray(data);
}

function invalidResponse() {
  return new Error("El backend devolvió una respuesta inesperada para Azure DevOps.");
}

/** @param {unknown} value */
function isNonNegativeInteger(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** @param {unknown} value */
function isOptionalText(value) {
  return value === undefined || typeof value === "string";
}

/** @param {number} runId */
function runLogsPath(runId) {
  if (!isNonNegativeInteger(runId) || runId === 0) throw new Error("El identificador de la ejecución no es válido.");
  return base + "/runs/" + runId + "/logs";
}

export const azureDevopsApi = {
  /**
   * @param {string} token
   * @param {{ refresh?: boolean, signal?: AbortSignal }} [options]
   * @returns {Promise<import("./qaHub").CatalogResponse>}
   */
  async getCatalog(token, { refresh, signal } = {}) {
    const data = await api.get(base + "/catalog" + (refresh ? "?refresh=true" : ""), token, signal);
    if (!isObject(data) || !Array.isArray(data.suites) || !isObject(data.agentsStatus) ||
        !data.suites.every((suite) => isObject(suite) && typeof suite.squad === "string" && suite.squad.trim())) {
      throw invalidResponse();
    }
    return data;
  },

  /**
   * @param {string} token
   * @param {{ pipelineId?: number, limit?: number, signal?: AbortSignal }} [options]
   * @returns {Promise<import("./qaHub").PipelineRun[]>}
   */
  async getRuns(token, { pipelineId, limit = RUN_LIMIT, signal } = {}) {
    const query = new URLSearchParams({ limit: String(limit) });
    if (pipelineId !== undefined) query.set("pipelineId", String(pipelineId));
    const data = await api.get(base + "/runs?" + query, token, signal);
    if (!Array.isArray(data)) throw invalidResponse();
    return data;
  },

  /**
   * @param {number} runId
   * @param {string} token
   * @param {AbortSignal} [signal]
   * @returns {Promise<import("./qaHub").RunDetailResponse>}
   */
  async getRunReport(runId, token, signal) {
    const data = await api.get(base + "/runs/" + runId + "/results", token, signal);
    if (!isObject(data) || data.runId !== runId || !Array.isArray(data.stages) || !isObject(data.summary) ||
        !Array.isArray(data.testResults) || !Array.isArray(data.artifacts)) throw invalidResponse();
    return data;
  },

  /**
   * @param {number} runId
   * @param {string} token
   * @param {AbortSignal} [signal]
   * @returns {Promise<import("./qaHub").RunLogsResponse>}
   */
  async getRunLogs(runId, token, signal) {
    const data = await api.get(runLogsPath(runId), token, signal);
    if (!isObject(data) || data.runId !== runId || !Array.isArray(data.logs) || !Array.isArray(data.failures) ||
        !data.logs.every((log) => isObject(log) && isNonNegativeInteger(log.logId) && typeof log.name === "string" &&
          (log.lineCount === undefined || isNonNegativeInteger(log.lineCount))) ||
        !data.failures.every((failure) => isObject(failure) && typeof failure.id === "string" &&
          typeof failure.name === "string" && Array.isArray(failure.messages) &&
          failure.messages.every((message) => typeof message === "string") &&
          [failure.stage, failure.job, failure.task, failure.finishedAt].every(isOptionalText) &&
          (failure.attempt === undefined || isNonNegativeInteger(failure.attempt)) &&
          (failure.logId === undefined || isNonNegativeInteger(failure.logId)))) throw invalidResponse();
    return data;
  },

  /**
   * @param {number} runId
   * @param {number} logId
   * @param {string} token
   * @param {AbortSignal} [signal]
   * @returns {Promise<import("./qaHub").RunLogPreviewResponse>}
   */
  async getRunLogPreview(runId, logId, token, signal) {
    if (!isNonNegativeInteger(logId)) throw new Error("El identificador del log no es válido.");
    const data = await api.get(runLogsPath(runId) + "/" + logId, token, signal);
    if (!isObject(data) || data.runId !== runId || data.logId !== logId || typeof data.text !== "string" ||
        typeof data.truncated !== "boolean" || !isOptionalText(data.errorAt)) throw invalidResponse();
    return data;
  },

  /**
   * @param {number} runId
   * @param {string} token
   * @param {AbortSignal} [signal]
   * @returns {Promise<Blob>}
   */
  async downloadRunLogs(runId, token, signal) {
    const file = await api.getBlob(runLogsPath(runId) + "/download", token, signal);
    if (!(file instanceof Blob) || file.type.split(";", 1)[0].trim().toLowerCase() !== "text/plain") {
      throw new Error("El backend no devolvió un archivo de logs de texto plano.");
    }
    return file;
  },

  /**
   * @param {import("./qaHub").TriggerRunRequest} payload
   * @param {string} token
   * @param {AbortSignal} [signal]
   * @returns {Promise<import("./qaHub").TriggerRunResponse>}
   */
  async triggerPipeline({ pipelineId, branch, templateParameters }, token, signal) {
    const data = await api.post(base + "/runs/trigger", { pipelineId, branch, templateParameters }, token, signal);
    if (!isObject(data) || !Number.isSafeInteger(data.runId) || data.runId <= 0 ||
        data.pipelineId !== pipelineId) throw invalidResponse();
    return data;
  },

  /**
   * @param {number} runId
   * @param {string} token
   * @param {AbortSignal} [signal]
   * @returns {Promise<{ success: boolean }>}
   */
  async cancelRun(runId, token, signal) {
    const data = await api.post(base + "/runs/" + runId + "/cancel", undefined, token, signal);
    if (!isObject(data) || typeof data.success !== "boolean") throw invalidResponse();
    return data;
  },
};
