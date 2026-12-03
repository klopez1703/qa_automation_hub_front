// frontend/src/context/WorkspaceContext.jsx
import React, { createContext, useContext, useState, useCallback } from "react";

export const WORKSPACES = [
  {
    id: "portal-automatizacion",
    name: "Portal Automatización",
    subtitle: "Operación QA & POS",
    defaultRoute: "/",
    azureProject: "Ficohsa-Digital-QA",
  },
  {
    id: "azure-pipelines",
    name: "Pipelines Azure DevOps",
    subtitle: "Self-Service Hub",
    defaultRoute: "/pipelines",
    azureProject: "Ficohsa-Digital-QA",
  },
];

const STORAGE_KEY = "qa-hub-active-workspace";

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const [workspaceId, setWorkspaceId] = useState(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEY);
      return WORKSPACES.some((w) => w.id === savedId)
        ? savedId
        : "portal-automatizacion";
    } catch {
      return "portal-automatizacion";
    }
  });

  const setWorkspace = useCallback((nextWorkspace) => {
    const nextId =
      typeof nextWorkspace === "string" ? nextWorkspace : nextWorkspace?.id;
    if (!nextId) return;

    try {
      localStorage.setItem(STORAGE_KEY, nextId);
    } catch {
      // Ignorar si storage está bloqueado
    }
    setWorkspaceId(nextId);
  }, []);

  const workspace =
    WORKSPACES.find((w) => w.id === workspaceId) || WORKSPACES[0];

  return (
    <WorkspaceContext.Provider
      value={{
        workspace,
        setWorkspace,
        workspaces: WORKSPACES,
        isPipelinesWorkspace: workspace.id === "azure-pipelines",
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace debe utilizarse dentro de un WorkspaceProvider");
  }
  return ctx;
}