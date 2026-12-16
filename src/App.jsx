import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";

import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import ExecuteScenarioPage from "./pages/ExecuteScenarioPage";
import ExecutionsPage from "./pages/ExecutionsPage";
import ScenariosAdminPage from "./pages/ScenariosAdminPage";
import UsersAdminPage from "./pages/UsersAdminPage";
import MatrixGeneratorPage from "./pages/MatrixGeneratorPage";
import TicketsPage from "./pages/TicketsPage";
import ChangePasswordPage from "./pages/ChangePassword";
import ProfilePage from "./pages/ProfilePage";
import ExecutionsPipelenesPage from "./pages/ExecutionsPipelenePage";
import { PIPELINE_PERMISSION } from "./api/azureDevopsApi";

import "./styles/theme.css";

function withLayout(children, { roles, anyPermissions } = {}) {
  return (
    <ProtectedRoute roles={roles} anyPermissions={anyPermissions}>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

function pipelineView(initialView) {
  return withLayout(<ExecutionsPipelenesPage initialView={initialView} />, {
    anyPermissions: [PIPELINE_PERMISSION],
  });
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <Routes>
            {/* Rutas públicas */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/cambiar-contrasena" element={<ChangePasswordPage />} />

            {/* Workspace 1: Portal Automatización */}
            <Route path="/" element={withLayout(<DashboardPage />)} />
            <Route path="/profile" element={withLayout(<ProfilePage />)} />

            <Route
              path="/executescenario"
              element={withLayout(<ExecuteScenarioPage />, {
                anyPermissions: ["PRUEBAS_EJECUTAR"],
              })}
            />

            <Route
              path="/executions"
              element={withLayout(<ExecutionsPage />, {
                anyPermissions: [
                  "HISTORIAL_VER_PROPIO",
                  "HISTORIAL_VER_SQUAD",
                  "HISTORIAL_VER_TODO",
                ],
              })}
            />

            <Route
              path="/matrix"
              element={withLayout(<MatrixGeneratorPage />, {
                anyPermissions: ["MATRIZ_VER"],
              })}
            />

            <Route path="/tickets" element={withLayout(<TicketsPage />)} />

            <Route
              path="/scenarios"
              element={withLayout(<ScenariosAdminPage />, {
                roles: ["ADMIN"],
                anyPermissions: ["CATALOGO_GESTIONAR"],
              })}
            />

            <Route
              path="/users"
              element={withLayout(<UsersAdminPage />, {
                roles: ["ADMIN"],
                anyPermissions: ["USUARIOS_GESTIONAR"],
              })}
            />

            {/* Workspace 2: Pipelines Azure DevOps (Self-Service Hub) */}
            <Route
              path="/pipelines"
              element={pipelineView("dashboard")}
            />
            <Route
              path="/pipelines/suites"
              element={pipelineView("catalog")}
            />
            <Route
              path="/pipelines/monitor"
              element={pipelineView("monitor")}
            />
            <Route
              path="/pipelines/history"
              element={pipelineView("history")}
            />
            <Route path="/pipelines/runs/:runId" element={pipelineView("report")} />

            {/* Redirección por si quedó algún enlace antiguo */}
            <Route path="/pipelene" element={<Navigate to="/pipelines" replace />} />
          </Routes>
        </BrowserRouter>
      </WorkspaceProvider>
    </AuthProvider>
  );
}
