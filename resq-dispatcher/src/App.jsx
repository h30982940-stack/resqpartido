import React from "react";
import { Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import DispatcherLayout from "./components/DispatcherLayout";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ManageAlerts from "./pages/ManageAlerts";
import ManageReports from "./pages/ManageReports";
import AnalyticsReport from "./pages/AnalyticsReport";
import Settings from "./pages/Settings";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DispatcherLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="alerts" element={<ManageAlerts />} />
        <Route path="reports" element={<ManageReports />} />
        <Route path="analytics" element={<AnalyticsReport />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
