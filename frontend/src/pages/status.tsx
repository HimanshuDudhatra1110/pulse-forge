import { ActivityIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { type StatusMonitor, useIncidents, useStatusPage } from "@/api/monitor-queries";
import { EmptyState, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { MaintenanceSection } from "@/components/maintenance-section";
import { IncidentTable, StateBadge } from "@/components/monitor-parts";
import { Card, CardContent } from "@/components/ui/card";
import { useCurrentProject } from "@/layouts/project-layout";
import { formatUptimePercent } from "@/lib/format";

const colour = (uptime: number | null) =>
  uptime === null
    ? "bg-muted"
    : uptime === 100
      ? "bg-primary"
      : uptime >= 99
        ? "bg-amber-500"
        : "bg-destructive";

// One bar a day, oldest first.
function History({ days }: { days: StatusMonitor["days"] }) {
  return (
    <ul className="flex h-8 gap-0.5" aria-label="Uptime for each of the last 30 days">
      {days.map((day) => {
        const text = `${day.date}: ${
          day.uptime === null ? "not monitored" : `${day.uptime}% up`
        }`;
        return (
          <li
            key={day.date}
            title={text}
            className={`flex-1 rounded-sm ${colour(day.uptime)}`}
          >
            <span className="sr-only">{text}</span>
          </li>
        );
      })}
    </ul>
  );
}

const headline = (monitors: StatusMonitor[]) => {
  const active = monitors.filter((m) => m.status === "active");
  const down = active.filter((m) => m.state === "down").length;
  if (down) return `${down} of ${active.length} monitors down`;
  if (active.some((m) => m.state === "pending")) return "Waiting for first results";
  return active.length ? "Everything is up" : "All monitors are paused";
};

export function StatusPage() {
  const project = useCurrentProject();
  const { data, error, isPending } = useStatusPage(project.pid);
  const [page, setPage] = useState(1);
  const incidents = useIncidents(project.pid, page);

  return (
    <>
      <PageHeader title="Status" description="Visible to members of this project." />
      {isPending && <Loading />}
      <ErrorMessage error={error} />

      {data?.monitors.length === 0 && (
        <EmptyState
          art="monitors"
          icon={ActivityIcon}
          title="Nothing to show yet"
          description="Add a monitor and its state appears here."
        />
      )}

      {data && data.monitors.length > 0 && (
        <>
          <Card className="py-4">
            <CardContent className="text-lg font-semibold">
              {headline(data.monitors)}
            </CardContent>
          </Card>
          {data.monitors.map((monitor) => (
            <Card key={monitor.pid} className="py-4">
              <CardContent className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to={`/projects/${project.pid}/monitors/${monitor.pid}`}
                    className="font-medium hover:underline"
                  >
                    {monitor.name}
                  </Link>
                  <span className="flex items-center gap-3 text-sm text-muted-foreground">
                    {formatUptimePercent(monitor.uptime)} over 30 days
                    <StateBadge monitor={monitor} />
                  </span>
                </div>
                <History days={monitor.days} />
              </CardContent>
            </Card>
          ))}

          <h2 className="font-medium">Incident history</h2>
          <ErrorMessage error={incidents.error} />
          {incidents.data && (
            <IncidentTable
              project={project.pid}
              rows={incidents.data.rows}
              paging={{ ...incidents.data, onPage: setPage }}
            />
          )}
        </>
      )}

      {data && data.monitors.length > 0 && (
        <MaintenanceSection
          base={`/projects/${project.pid}`}
          canManage={project.role === "owner"}
        />
      )}
    </>
  );
}
