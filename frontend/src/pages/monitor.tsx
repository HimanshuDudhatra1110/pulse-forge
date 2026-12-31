import { ActivityIcon, PauseIcon, PencilIcon, PlayIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  type MonitorDetail,
  useDeleteMonitor,
  useIncidents,
  useMonitor,
  useMonitorStatus,
} from "@/api/monitor-queries";
import { ConfirmAction, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { CopyButton } from "@/components/copy-button";
import { MonitorForm } from "@/components/monitor-form";
import { IncidentTable, KIND, StateBadge } from "@/components/monitor-parts";
import { StatTile } from "@/components/stats";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useCurrentProject } from "@/layouts/project-layout";
import {
  formatDate,
  formatDateTime,
  formatEvery,
  formatUptimePercent,
} from "@/lib/format";

const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

function ResponseChart({ points }: { points: MonitorDetail["response"] }) {
  return (
    <Card className="gap-2">
      <CardHeader>
        <CardTitle className="text-sm">Response time, last 24 hours</CardTitle>
      </CardHeader>
      <CardContent>
        {points.some((p) => p.latencyMs !== null) ? (
          <ChartContainer
            config={{ latencyMs: { label: "Milliseconds", color: "var(--chart-1)" } }}
            className="h-48 w-full"
          >
            <AreaChart data={points}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="t"
                type="number"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(t: number) => time.format(t * 1000)}
                tickLine={false}
                axisLine={false}
              />
              <YAxis width={48} tickLine={false} axisLine={false} unit=" ms" />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, items) =>
                      formatDateTime(Number(items[0]?.payload.t) * 1000)
                    }
                  />
                }
              />
              <Area
                dataKey="latencyMs"
                type="monotone"
                stroke="var(--color-latencyMs)"
                fill="var(--color-latencyMs)"
                fillOpacity={0.15}
                // A single point has no line to draw.
                dot={points.length === 1}
                isAnimationActive={false}
              />
            </AreaChart>
          </ChartContainer>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No answers yet.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function MonitorPage() {
  const project = useCurrentProject();
  const { monitorPid = "" } = useParams();
  const navigate = useNavigate();
  const { data, error, isPending } = useMonitor(project.pid, monitorPid);
  const [page, setPage] = useState(1);
  const incidents = useIncidents(project.pid, page, monitorPid);
  const status = useMonitorStatus(project.pid, monitorPid);
  const remove = useDeleteMonitor(project.pid, monitorPid);
  const [editing, setEditing] = useState(false);

  if (isPending) return <Loading />;
  if (!data) return <ErrorMessage error={error} />;

  const { monitor, uptime } = data;
  const isOwner = project.role === "owner";
  const paused = monitor.status === "paused";

  return (
    <>
      <PageHeader
        title={monitor.name}
        description={`${KIND[monitor.kind]} · ${formatEvery(monitor.intervalSeconds)}${
          monitor.url ? ` · ${monitor.url}` : ""
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StateBadge monitor={monitor} />
          {isOwner && (
            <>
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <PencilIcon />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={status.isPending}
                onClick={() => status.mutate(paused ? "active" : "paused")}
              >
                {paused ? <PlayIcon /> : <PauseIcon />}
                {paused ? "Resume" : "Pause"}
              </Button>
              <ConfirmAction
                trigger={
                  <Button variant="destructive" size="sm">
                    <Trash2Icon />
                    Delete
                  </Button>
                }
                title={`Delete ${monitor.name}?`}
                description="Its history and incidents are deleted too. This cannot be undone."
                confirmLabel="Delete"
                onConfirm={() =>
                  remove.mutate(undefined, {
                    onSuccess: () => navigate(`/projects/${project.pid}/monitors`),
                  })
                }
              />
            </>
          )}
        </div>
      </PageHeader>

      <ErrorMessage error={status.error ?? remove.error} />
      {monitor.lastError && !paused && (
        <ErrorMessage error={new Error(monitor.lastError)} />
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          icon={ActivityIcon}
          label="Uptime, 24 hours"
          value={formatUptimePercent(uptime.day)}
        />
        <StatTile
          icon={ActivityIcon}
          label="Uptime, 7 days"
          value={formatUptimePercent(uptime.week)}
        />
        <StatTile
          icon={ActivityIcon}
          label="Uptime, 30 days"
          value={formatUptimePercent(uptime.month)}
        />
      </div>

      {(monitor.sslExpiresAt || monitor.domainExpiresAt) && (
        <p className="text-sm text-muted-foreground">
          {[
            monitor.sslExpiresAt &&
              `SSL certificate runs out ${formatDate(monitor.sslExpiresAt)}`,
            monitor.domainExpiresAt &&
              `Domain runs out ${formatDate(monitor.domainExpiresAt)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}

      {monitor.pingUrl && (
        <Card className="gap-2">
          <CardHeader>
            <CardTitle className="text-sm">Address the job calls</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              Keep it secret. Add this to the end of your cron line; a failed job calls
              the same address with /fail.
            </p>
            <code className="block overflow-x-auto rounded-md bg-muted p-2 text-xs">
              {`&& curl -fsS -m 10 ${monitor.pingUrl} || curl -fsS -m 10 ${monitor.pingUrl}/fail`}
            </code>
            <CopyButton value={monitor.pingUrl} label="Copy address" />
          </CardContent>
        </Card>
      )}

      {monitor.kind === "http" && <ResponseChart points={data.response} />}

      <h2 className="font-medium">Incidents</h2>
      <ErrorMessage error={incidents.error} />
      {incidents.data && (
        <IncidentTable
          project={project.pid}
          rows={incidents.data.rows}
          paging={{ ...incidents.data, onPage: setPage }}
        />
      )}

      {editing && (
        <MonitorForm
          project={project.pid}
          monitor={monitor}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
