import { Navigate, Outlet, useLocation } from "react-router";

import { useMe } from "@/api/queries";
import { AppSidebar } from "@/components/app-sidebar";
import { ErrorMessage, Loading } from "@/components/common";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

// On a phone the sidebar is a closed drawer, so a small bar opens it. On a wider
// screen these buttons live in the sidebar and pages start at the top. Only one
// ThemeToggle is mounted at a time: it is what applies the theme.
function MobileBar() {
  const { isMobile } = useSidebar();
  if (!isMobile) return null;

  return (
    <header className="sticky top-0 z-10 flex h-11 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur">
      <SidebarTrigger />
      <LogoMark />
      <div className="ml-auto">
        <ThemeToggle />
      </div>
    </header>
  );
}

// Everything inside needs a signed-in user.
export function AppLayout() {
  const { data: user, isPending, error } = useMe();
  const location = useLocation();

  if (isPending) return <Loading />;
  // A failed background refresh keeps the page, and what was typed in it.
  if (error && user === undefined) {
    return (
      <div className="mx-auto max-w-md p-8">
        <ErrorMessage error={error} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <SidebarProvider>
      <AppSidebar user={user} />
      <SidebarInset>
        <MobileBar />
        <div className="flex w-full flex-1 flex-col gap-4 p-3 md:px-4">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
