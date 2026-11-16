import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import DashboardLayout from "@/components/layout/DashboardLayout";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import IntegrationGuidePage from "@/pages/IntegrationGuidePage";
import DashboardPage from "@/pages/DashboardPage";
import AccountsPage from "@/pages/AccountsPage";
import AccountDetailPage from "@/pages/AccountDetailPage";
import ConversationsPage from "@/pages/ConversationsPage";
import OrdersPage from "@/pages/OrdersPage";
import VoiceTestPage from "@/pages/VoiceTestPage";
import WidgetPreviewPage from "@/pages/WidgetPreviewPage";
import SettingsPage from "@/pages/SettingsPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Public: a developer with no account must be able to read the spec. */}
        <Route path="/guide/:token" element={<IntegrationGuidePage />} />

        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/accounts/:id" element={<AccountDetailPage />} />
          <Route path="/conversations" element={<ConversationsPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/voice-test" element={<VoiceTestPage />} />
          <Route path="/widget" element={<WidgetPreviewPage />} />
          <Route path="/integration-guide" element={<IntegrationGuidePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
