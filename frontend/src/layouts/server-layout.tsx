import { cn } from "cn";
import { SearchXIcon } from "lucide-react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useOutletContext,
  useParams,
} from "react-router";
import { ApiError } from "@/api/client";
import { useServer } from "@/api/server-queries";
import type { ServerDetail } from "@/api/server-types";
import { EmptyState, Loading, PageHeader } from "@/components/common";
import { HealthBadge } from "@/components/stats";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errorMessage, timeAgo } from "@/lib/format";

const TABS = [
  ["", "Overview"],
  ["entries", "Entries"],
  ["files", "File changes"],
  ["ssh", "SSH logins"],
  ["alerts", "Alert settings"],
  ["members", "Members"],
  ["setup", "Setup"],
  ["settings", "Settings"],
] as const;

// Keeps the chosen time range when moving between the tabs that use it.
const RANGED = new Set(["", "entries", "files", "ssh"]);

export function ServerLayout() {
  const { serverPid = "" } = useParams();
  const { search } = useLocation();
  const { data: server, isPending, error } = useServer(serverPid);

  if (isPending) return <Loading />;
  // A failed refresh keeps the page; "not found" means access is gone.
  if (!server || (error instanceof ApiError && error.status === 404)) {
    return (
      <EmptyState
        icon={SearchXIcon}
        title="Server unavailable"
        description={errorMessage(error)}
      >
        <Button asChild>
          <Link to="/servers">All servers</Link>
        </Button>
      </EmptyState>
    );
  }

  return (
    <>
      <PageHeader
        title={server.name}
        description={
          server.lastSeenAt
            ? `Last report ${timeAgo(server.lastSeenAt)}`
            : "No report received yet"
        }
      >
        <div className="flex items-center gap-2">
          <HealthBadge health={server.health} />
          <Badge variant="outline" className="font-mono">
            {server.pid}
          </Badge>
        </div>
      </PageHeader>

      <nav
        className="flex gap-1 overflow-x-auto overflow-y-hidden border-b"
        aria-label="Server sections"
      >
        {TABS.map(([path, label]) => (
          <NavLink
            key={path}
            to={{ pathname: path, search: RANGED.has(path) ? search : "" }}
            end
            className={({ isActive }) =>
              cn(
                "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                isActive
                  ? "border-primary font-medium"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={server} />
    </>
  );
}

export const useCurrentServer = () => useOutletContext<ServerDetail>();
