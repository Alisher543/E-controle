// src/router.tsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { SchoolsPage } from "./pages/SchoolsPage";
import { InspectionFormPage } from "./pages/InspectionFormPage";
import { InspectionChecklistPage } from "./pages/InspectionChecklistPage";
import { InspectionsListPage } from "./pages/InspectionsListPage";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { RequireAuth } from "./components/RequireAuth";


export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/schools"
          element={
            <RequireAuth>
              <Layout>
                <SchoolsPage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/inspections"
          element={
            <RequireAuth>
              <Layout>
                <InspectionsListPage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/inspections/new"
          element={
            <RequireAuth>
              <Layout>
                <InspectionFormPage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/inspections/:id"
          element={
            <RequireAuth>
              <Layout>
                <InspectionChecklistPage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/"
          element={<Navigate to="/schools" replace />}
        />

        <Route
          path="*"
          element={<Navigate to="/schools" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}
