import { ActivityIcon, AlertTriangleIcon, ServerIcon } from "lucide-react";
import { Link } from "react-router";

import { useDashboard } from "@/api/care-queries";
import { EmptyState, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { DataTable } from "@/components/data-table";
import { HealthBadge, StatTile } from "@/components/stats";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatSpan, timeAgo } from "@/lib/format";

export function DashboardPage() {
  const { data, error, isPending } = useDashboard();

  if (isPending) return <Loading />;
  if (!data) return <ErrorMessage error={error} />;

  const { monitors, incidents, servers, alerts } = data;
  const online = servers.filter((server) => server.health === "online").length;
  const troubled = servers.filter((server) => server.health !== "online");
  const now = new Date().toISOString();

  if (!monitors.total && !servers.length) {
    return (
      <EmptyState
        art="monitors"
        icon={ActivityIcon}
        title="Nothing is being watched yet"
        description="Add a monitor to a project, or connect a server."
      >
        <Button asChild>
          <Link to="/projects">Go to projects</Link>
        </Button>
      </EmptyState>
    );
  }

  return (
    <>
      <PageHeader title="Dashboard" description="What needs a look right now." />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          icon={ActivityIcon}
          label="Monitors up"
          value={`${monitors.up} of ${monitors.total}`}
        />
        <StatTile
          icon={AlertTriangleIcon}
          label="Monitors down"
          value={String(monitors.down)}
        />
        <StatTile
          icon={ServerIcon}
          label="Servers reporting"
          value={`${online} of ${servers.length}`}
        />
      </div>

      <h2 className="font-medium">Open incidents</h2>
      <DataTable
        rows={incidents}
        rowKey={(row) => row.pid}
        empty="Nothing is down"
        columns={[
          {
            header: "Monitor",
            cell: (row) => (
              <Link
                to={`/projects/${row.projectPid}/monitors/${row.monitorPid}`}
                className="font-medium hover:underline"
              >
                {row.monitorName}
              </Link>
            ),
          },
          { header: "Project", cell: (row) => row.projectName },
          {
            header: "Reason",
            className: "whitespace-normal",
            cell: (row) => row.cause,
          },
          { header: "Down for", cell: (row) => formatSpan(row.startedAt, now) },
          {
            header: "Taken",
            cell: (row) => (row.acknowledgedAt ? "Yes" : "Not yet"),
          },
        ]}
      />

      {troubled.length > 0 && (
        <>
          <h2 className="font-medium">Servers not reporting</h2>
          <DataTable
            rows={troubled}
            rowKey={(row) => row.pid}
            empty=""
            columns={[
              {
                header: "Server",
                cell: (row) => (
                  <Link
                    to={`/servers/${row.pid}`}
                    className="font-medium hover:underline"
                  >
                    {row.name}
                  </Link>
                ),
              },
              { header: "State", cell: (row) => <HealthBadge health={row.health} /> },
              {
                header: "Last report",
                cell: (row) => (row.lastSeenAt ? timeAgo(row.lastSeenAt) : "Never"),
              },
            ]}
          />
        </>
      )}

      <div className="flex items-center justify-between">
        <h2 className="font-medium">Latest alerts</h2>
        <Link to="/alerts" className="text-sm text-primary hover:underline">
          All alerts
        </Link>
      </div>
      <DataTable
        rows={alerts}
        rowKey={(row) => row.pid}
        empty="No alerts yet"
        columns={[
          {
            header: "Subject",
            className: "whitespace-normal",
            cell: (row) => row.subject,
          },
          { header: "Source", cell: (row) => row.sourceName },
          { header: "Time", cell: (row) => formatDateTime(row.createdAt) },
        ]}
      />
    </>
  );
}
