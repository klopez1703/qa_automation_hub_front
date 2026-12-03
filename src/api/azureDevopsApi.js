import { api } from "./client";

function getStoredToken() {
  try {
    const raw = localStorage.getItem("qa-hub-auth");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token || parsed?.accessToken || null;
  } catch {
    return null;
  }
}

export const azureDevopsApi = {
  getSuites: (project) => {
    const qs = project ? `?project=${encodeURIComponent(project)}` : "";
    return api.get(`/executions/suites${qs}`, getStoredToken());
  },

  getActiveRuns: (project) => {
    const qs = project ? `?project=${encodeURIComponent(project)}` : "";
    return api.get(`/executions/runs/active${qs}`, getStoredToken());
  },

  getHistory: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    const path = query
      ? `/executions/runs/history?${query}`
      : "/executions/runs/history";
    return api.get(path, getStoredToken());
  },

  getRunReport: (runId, project) => {
    const qs = project ? `?project=${encodeURIComponent(project)}` : "";
    return api.get(`/executions/runs/${runId}/report${qs}`, getStoredToken());
  },

  triggerPipeline: ({
    project,
    pipelineId,
    branch,
    environment,
    tags,
    workers,
  }) => {
    return api.post(
      `/executions/pipelines/${pipelineId}/trigger`,
      { project, branch, environment, tags, workers },
      getStoredToken()
    );
  },

  cancelRun: (buildId, project) => {
    return api.post(
      `/executions/runs/${buildId}/cancel`,
      { project },
      getStoredToken()
    );
  },
};