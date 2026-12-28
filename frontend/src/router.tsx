import { createBrowserRouter } from "react-router";

import { AppLayout } from "@/layouts/app-layout";
import { AuthLayout } from "@/layouts/auth-layout";
import { ProjectLayout } from "@/layouts/project-layout";
import { HomePage } from "@/pages/home";
import { LoginPage } from "@/pages/login";
import { MembersPage } from "@/pages/members";
import { NotFoundPage } from "@/pages/not-found";
import { OverviewPage } from "@/pages/overview";
import { ProjectSettingsPage } from "@/pages/project-settings";
import { ProjectsPage } from "@/pages/projects";
import { RegisterPage } from "@/pages/register";
import { SessionsPage } from "@/pages/sessions";

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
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
          { path: "members", element: <MembersPage /> },
          { path: "settings", element: <ProjectSettingsPage /> },
        ],
      },
      { path: "/account/sessions", element: <SessionsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
