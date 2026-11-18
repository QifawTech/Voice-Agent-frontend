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
import AgentPickerPage from "@/pages/AgentPickerPage";
import RemindersAgendaPage from "@/pages/RemindersAgendaPage";
import ReminderFormPage from "@/pages/ReminderFormPage";
import PeoplePage from "@/pages/PeoplePage";
import OutstandingPage from "@/pages/OutstandingPage";
import CustomersPage from "@/pages/CustomersPage";
import InvoicesPage from "@/pages/InvoicesPage";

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
          <Route path="/agents/new" element={<AgentPickerPage />} />
        </Route>

        {/*
          Agent-scoped pages. The slug in the path is what decides which agent
          the sidebar draws, so the layout is mounted again here with :slug in
          scope — a bookmarked /a/my-reminders/reminders has to open the right
          agent on a cold load, before any click has happened.
        */}
        <Route path="/a/:slug" element={<DashboardLayout />}>
          <Route path="dashboard" element={<DashboardPage />} />

          {/* Nudge */}
          <Route path="reminders" element={<RemindersAgendaPage />} />
          <Route path="reminders/new" element={<ReminderFormPage />} />
          <Route path="reminders/:reminderId" element={<ReminderFormPage />} />
          <Route path="people" element={<PeoplePage />} />

          {/* Vasool */}
          <Route path="outstanding" element={<OutstandingPage />} />
          <Route path="invoices" element={<InvoicesPage />} />
          <Route path="invoices/new" element={<InvoicesPage />} />
          <Route path="customers" element={<CustomersPage />} />

          {/*
            The restaurant pages, same components as the flat routes above.
            They are mounted here as well so that every tab inside an agent
            keeps the slug in the URL — without this, clicking Orders while
            inside a restaurant agent lands on a slugless path, the layout
            reads "no agent", and the sidebar throws you back to the
            account-level menu.
          */}
          <Route path="conversations" element={<ConversationsPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="voice-test" element={<VoiceTestPage />} />
          <Route path="widget" element={<WidgetPreviewPage />} />
          <Route path="integration-guide" element={<IntegrationGuidePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
