import { Navigate, Outlet, useLocation } from "react-router";

import { useMe } from "@/api/queries";
import { AppSidebar } from "@/components/app-sidebar";
import { ErrorMessage, Loading } from "@/components/common";
import { ThemeToggle } from "@/components/theme";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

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
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
          <SidebarTrigger />
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4"
          />
          <span className="text-sm text-muted-foreground">PulseForge</span>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>
        <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
