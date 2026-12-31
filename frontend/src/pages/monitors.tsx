import { ActivityIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { useMonitors } from "@/api/monitor-queries";
import { EmptyState, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { DataTable } from "@/components/data-table";
import { MonitorForm } from "@/components/monitor-form";
import { KIND, StateBadge } from "@/components/monitor-parts";
import { Button } from "@/components/ui/button";
import { useCurrentProject } from "@/layouts/project-layout";
import { formatEvery, timeAgo } from "@/lib/format";

export function MonitorsPage() {
  const project = useCurrentProject();
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const { data, error, isPending } = useMonitors(project.pid, page);
  const isOwner = project.role === "owner";

  const newButton = isOwner && (
    <Button onClick={() => setAdding(true)}>
      <PlusIcon />
      New monitor
    </Button>
  );

  return (
    <>
      <PageHeader title="Monitors" description="APIs and scheduled jobs being watched.">
        {data && data.total > 0 && newButton}
      </PageHeader>

      {isPending && <Loading />}
      <ErrorMessage error={error} />

      {data?.total === 0 && (
        <EmptyState
          art="monitors"
          icon={ActivityIcon}
          title="Watch your first API or job"
          description={
            isOwner
              ? "PulseForge emails you when an API stops answering or a scheduled job does not run."
              : "A project owner has not added any monitors yet."
          }
        >
          {newButton}
        </EmptyState>
      )}

      {data && data.total > 0 && (
        <DataTable
          rows={data.monitors}
          rowKey={(monitor) => monitor.pid}
          empty="No monitors"
          paging={{ ...data, noun: "monitor", onPage: setPage }}
          columns={[
            {
              header: "Name",
              cell: (monitor) => (
                <Link to={monitor.pid} className="font-medium hover:underline">
                  {monitor.name}
                </Link>
              ),
            },
            { header: "State", cell: (monitor) => <StateBadge monitor={monitor} /> },
            { header: "Type", cell: (monitor) => KIND[monitor.kind] },
            {
              header: "Schedule",
              cell: (monitor) => formatEvery(monitor.intervalSeconds),
            },
            {
              header: "Last heard",
              cell: (monitor) =>
                monitor.lastCheckedAt ? timeAgo(monitor.lastCheckedAt) : "Never",
            },
            {
              header: "Response",
              align: "right",
              cell: (monitor) =>
                monitor.lastLatencyMs === null ? "–" : `${monitor.lastLatencyMs} ms`,
            },
          ]}
        />
      )}

      {adding && <MonitorForm project={project.pid} onClose={() => setAdding(false)} />}
    </>
  );
}
