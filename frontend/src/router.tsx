import { createBrowserRouter } from "react-router";
import { AdminLayout } from "@/layouts/admin-layout";
import { AppLayout } from "@/layouts/app-layout";
import { AuthLayout } from "@/layouts/auth-layout";
import { ProjectLayout } from "@/layouts/project-layout";
import { ServerLayout } from "@/layouts/server-layout";
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "@/pages/account-links";
import { EmailSettingsPage } from "@/pages/admin/email-settings";
import { EmailTemplatesPage } from "@/pages/admin/email-templates";
import { UsersPage } from "@/pages/admin/users";
import { AlertsPage } from "@/pages/alerts";
import { CrashPage } from "@/pages/crash";
import { HomePage } from "@/pages/home";
import { InvitePage } from "@/pages/invite";
import { LoginPage } from "@/pages/login";
import { MembersPage } from "@/pages/members";
import { MonitorsPage } from "@/pages/monitors";
import { NotFoundPage } from "@/pages/not-found";
import { OverviewPage } from "@/pages/overview";
import { PeoplePage } from "@/pages/people";
import { ProjectSettingsPage } from "@/pages/project-settings";
import { ProjectsPage } from "@/pages/projects";
import { RegisterPage } from "@/pages/register";
import { ServerAlertSettingsPage } from "@/pages/server/alert-settings";
import { ServerEntriesPage } from "@/pages/server/entries";
import { ServerFileChangesPage } from "@/pages/server/file-changes";
import { ServerMembersPage } from "@/pages/server/members";
import { ServerSettingsPage } from "@/pages/server/settings";
import { ServerSetupPage } from "@/pages/server/setup";
import { ServerSshLoginsPage } from "@/pages/server/ssh-logins";
import { ServersPage } from "@/pages/servers";
import { SessionsPage } from "@/pages/sessions";
import { StatusPage } from "@/pages/status";

export const router = createBrowserRouter([
  {
    errorElement: <CrashPage />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: "/login", element: <LoginPage /> },
          { path: "/register", element: <RegisterPage /> },
          { path: "/forgot-password", element: <ForgotPasswordPage /> },
        ],
      },
      {
        // Links from emails work whether or not someone is signed in.
        element: <AuthLayout anyone />,
        children: [
          { path: "/reset-password", element: <ResetPasswordPage /> },
          { path: "/verify-email", element: <VerifyEmailPage /> },
          { path: "/invite", element: <InvitePage /> },
        ],
      },
      {
        element: <AppLayout />,
        children: [
          { path: "/", element: <HomePage /> },
          { path: "/projects", element: <ProjectsPage /> },
          {
            path: "/projects/:projectPid",
            element: <ProjectLayout />,
            children: [
              { index: true, element: <OverviewPage /> },
              { path: "monitors", element: <MonitorsPage /> },
              {
                path: "monitors/:monitorPid",
                // Holds a chart, so it is loaded when first opened.
                lazy: async () => ({
                  Component: (await import("@/pages/monitor")).MonitorPage,
                }),
              },
              { path: "status", element: <StatusPage /> },
              { path: "members", element: <MembersPage /> },
              { path: "settings", element: <ProjectSettingsPage /> },
            ],
          },
          { path: "/servers", element: <ServersPage /> },
          {
            path: "/servers/:serverPid",
            element: <ServerLayout />,
            children: [
              {
                index: true,
                // Holds the charts, so it is loaded when first opened.
                lazy: async () => ({
                  Component: (await import("@/pages/server/overview")).ServerOverviewPage,
                }),
              },
              { path: "entries", element: <ServerEntriesPage /> },
              { path: "files", element: <ServerFileChangesPage /> },
              { path: "ssh", element: <ServerSshLoginsPage /> },
              { path: "alerts", element: <ServerAlertSettingsPage /> },
              { path: "members", element: <ServerMembersPage /> },
              { path: "setup", element: <ServerSetupPage /> },
              { path: "settings", element: <ServerSettingsPage /> },
            ],
          },
          { path: "/alerts", element: <AlertsPage /> },
          { path: "/people", element: <PeoplePage /> },
          {
            path: "/admin",
            element: <AdminLayout />,
            children: [
              { path: "users", element: <UsersPage /> },
              { path: "email-templates", element: <EmailTemplatesPage /> },
              {
                path: "email-templates/:templatePid",
                lazy: async () => ({
                  Component: (await import("@/pages/admin/email-template"))
                    .EmailTemplatePage,
                }),
              },
              { path: "email", element: <EmailSettingsPage /> },
            ],
          },
          { path: "/account/sessions", element: <SessionsPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
