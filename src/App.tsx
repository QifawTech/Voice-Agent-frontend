import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import DashboardLayout from "@/components/layout/DashboardLayout";
import AgentTypeGate from "@/components/layout/AgentTypeGate";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import IntegrationGuidePage from "@/pages/IntegrationGuidePage";
import DashboardPage from "@/pages/DashboardPage";
import DashboardRoute from "@/pages/DashboardRoute";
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
import MyRemindersPage from "@/pages/MyRemindersPage";
import PeoplePage from "@/pages/PeoplePage";
import OutstandingPage from "@/pages/OutstandingPage";
import CustomersPage from "@/pages/CustomersPage";
import InvoicesPage from "@/pages/InvoicesPage";
import AgentConfigRoute from "@/pages/AgentConfigRoute";
import ChannelConfigPage from "@/pages/ChannelConfigPage";
import SalesConversationsPage from "@/pages/SalesConversationsPage";
import SalesTestChatPage from "@/pages/SalesTestChatPage";
import SalesMessagesPage from "@/pages/SalesMessagesPage";
import SalesFollowupsPage from "@/pages/SalesFollowupsPage";
import SalesBroadcastsPage from "@/pages/SalesBroadcastsPage";
import SalesCatalogPage from "@/pages/SalesCatalogPage";
import SalesCampaignsPage from "@/pages/SalesCampaignsPage";
import SalesLeadsPage from "@/pages/SalesLeadsPage";
import SalesOverviewPage from "@/pages/SalesOverviewPage";
import SalesSettingsPage from "@/pages/SalesSettingsPage";
import PrivacyPolicyPage from "@/pages/PrivacyPolicyPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Public: Meta checks this URL before approving WhatsApp. No login. */}
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />

        {/* Public: a developer with no account must be able to read the spec. */}
        <Route path="/guide/:token" element={<IntegrationGuidePage />} />

        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardRoute />} />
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
          <Route
            path="dashboard"
            element={
              <AgentTypeGate allow={["restaurant"]}>
                <DashboardPage />
              </AgentTypeGate>
            }
          />

          {/* Nudge */}
          <Route
            path="reminders"
            element={
              <AgentTypeGate allow={["nudge"]}>
                <RemindersAgendaPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="my-reminders"
            element={
              <AgentTypeGate allow={["nudge"]}>
                <MyRemindersPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="reminders/new"
            element={
              <AgentTypeGate allow={["nudge"]}>
                <ReminderFormPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="reminders/:reminderId"
            element={
              <AgentTypeGate allow={["nudge"]}>
                <ReminderFormPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="people"
            element={
              <AgentTypeGate allow={["nudge"]}>
                <PeoplePage />
              </AgentTypeGate>
            }
          />

          {/* WhatsApp sales */}
          <Route
            path="sales-chats"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesConversationsPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-test"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesTestChatPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-messages"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesMessagesPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-followups"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesFollowupsPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-broadcasts"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesBroadcastsPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-catalog"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesCatalogPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-overview"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesOverviewPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-leads"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesLeadsPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-campaigns"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesCampaignsPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="sales-settings"
            element={
              <AgentTypeGate allow={["sales"]}>
                <SalesSettingsPage />
              </AgentTypeGate>
            }
          />

          {/* Vasool */}
          <Route
            path="outstanding"
            element={
              <AgentTypeGate allow={["vasool"]}>
                <OutstandingPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="invoices"
            element={
              <AgentTypeGate allow={["vasool"]}>
                <InvoicesPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="invoices/new"
            element={
              <AgentTypeGate allow={["vasool"]}>
                <InvoicesPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="customers"
            element={
              <AgentTypeGate allow={["vasool"]}>
                <CustomersPage />
              </AgentTypeGate>
            }
          />

          {/*
            Every agent's own settings. Nudge and Vasool: where reminders are
            sent from. Restaurant: its API, voice, tools and widget.
          */}
          <Route
            path="config"
            element={
              <AgentTypeGate allow={["nudge", "vasool", "restaurant"]}>
                <AgentConfigRoute />
              </AgentTypeGate>
            }
          />

          {/*
            Where Nudge and Vasool send from: WhatsApp, email, phone. Not for
            a restaurant, which answers calls rather than placing them.
          */}
          <Route
            path="channels"
            element={
              <AgentTypeGate allow={["nudge", "vasool", "sales"]}>
                <ChannelConfigPage />
              </AgentTypeGate>
            }
          />

          {/*
            The restaurant pages, same components as the flat routes above.
            They are mounted here as well so that every tab inside an agent
            keeps the slug in the URL — without this, clicking Orders while
            inside a restaurant agent lands on a slugless path, the layout
            reads "no agent", and the sidebar throws you back to the
            account-level menu.
          */}
          <Route
            path="conversations"
            element={
              <AgentTypeGate allow={["restaurant"]}>
                <ConversationsPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="orders"
            element={
              <AgentTypeGate allow={["restaurant"]}>
                <OrdersPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="voice-test"
            element={
              <AgentTypeGate allow={["restaurant"]}>
                <VoiceTestPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="widget"
            element={
              <AgentTypeGate allow={["restaurant"]}>
                <WidgetPreviewPage />
              </AgentTypeGate>
            }
          />
          <Route
            path="integration-guide"
            element={
              <AgentTypeGate allow={["restaurant"]}>
                <IntegrationGuidePage />
              </AgentTypeGate>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
