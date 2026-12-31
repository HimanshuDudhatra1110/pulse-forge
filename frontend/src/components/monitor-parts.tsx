import { useState } from "react";
import { Link } from "react-router";

import type { Incident, Monitor } from "@/api/monitor-queries";
import { DataTable } from "@/components/data-table";
import { IncidentPanel } from "@/components/incident-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatSpan } from "@/lib/format";

export function StateBadge({ monitor }: { monitor: Pick<Monitor, "state" | "status"> }) {
  if (monitor.status === "paused") return <Badge variant="outline">Paused</Badge>;
  if (monitor.state === "down") return <Badge variant="destructive">Down</Badge>;
  if (monitor.state === "up") return <Badge>Up</Badge>;
  return <Badge variant="secondary">Waiting</Badge>;
}

export const KIND = { http: "API", heartbeat: "Scheduled job" };

export function IncidentTable({
  project,
  rows,
  paging,
}: {
  project: string;
  rows: Incident[];
  paging: {
    page: number;
    pages: number;
    total: number;
    perPage: number;
    onPage: (page: number) => void;
  };
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <>
      <DataTable
        rows={rows}
        rowKey={(incident) => incident.pid}
        empty="No incidents"
        paging={{ ...paging, noun: "incident" }}
        columns={[
          {
            header: "Monitor",
            cell: (incident) => (
              <Link
                to={`/projects/${project}/monitors/${incident.monitorPid}`}
                className="font-medium hover:underline"
              >
                {incident.monitorName}
              </Link>
            ),
          },
          {
            header: "Reason",
            className: "whitespace-normal",
            cell: (incident) => incident.cause,
          },
          { header: "Started", cell: (incident) => formatDateTime(incident.startedAt) },
          {
            header: "Lasted",
            cell: (incident) =>
              incident.resolvedAt ? (
                formatSpan(incident.startedAt, incident.resolvedAt)
              ) : (
                <Badge variant="destructive">Ongoing</Badge>
              ),
          },
          {
            header: "",
            cell: (incident) => (
              <Button variant="ghost" size="sm" onClick={() => setOpen(incident.pid)}>
                {incident.acknowledgedAt ? "Acknowledged · notes" : "Notes"}
              </Button>
            ),
          },
        ]}
      />
      {open && (
        <IncidentPanel project={project} pid={open} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
