import {
  CpuIcon,
  FileWarningIcon,
  GaugeIcon,
  HardDriveIcon,
  MemoryStickIcon,
  RadioIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { useMetrics } from "@/api/server-queries";
import { ErrorMessage, Loading } from "@/components/common";
import { CredentialsHint } from "@/components/credentials-hint";
import { TimeRangeBar } from "@/components/list-controls";
import { MetricChart, type MetricKey } from "@/components/metric-chart";
import { ReportView } from "@/components/report-view";
import { StatTile } from "@/components/stats";
import { useTimeRange } from "@/hooks/use-time-range";
import { useCurrentServer } from "@/layouts/server-layout";
import { formatBytes, formatDateTime, formatNumber, formatPercent } from "@/lib/format";

const CHARTS: {
  title: string;
  series: { key: MetricKey; label: string }[];
  format?: (value: number) => string;
  max?: number;
  // Only shown when the server reports it.
  optional?: boolean;
}[] = [
  {
    title: "CPU",
    series: [
      { key: "cpu", label: "Usage" },
      { key: "iowait", label: "I/O wait" },
    ],
    format: formatPercent,
    max: 100,
  },
  {
    title: "Memory",
    series: [
      { key: "mem", label: "Memory" },
      { key: "swap", label: "Swap" },
    ],
    format: formatPercent,
    max: 100,
  },
  {
    title: "Load average",
    series: [
      { key: "load1", label: "1 min" },
      { key: "load5", label: "5 min" },
      { key: "load15", label: "15 min" },
    ],
  },
  {
    title: "Fullest disk",
    series: [{ key: "disk", label: "Used" }],
    format: formatPercent,
    max: 100,
  },
  {
    title: "Network",
    series: [
      { key: "rx", label: "Received" },
      { key: "tx", label: "Sent" },
    ],
    format: (value) => `${formatBytes(value)}/s`,
  },
  {
    title: "MySQL threads",
    series: [
      { key: "mysqlConnected", label: "Connected" },
      { key: "mysqlRunning", label: "Running" },
    ],
    optional: true,
  },
  {
    title: "Apache workers",
    series: [
      { key: "apacheBusy", label: "Busy" },
      { key: "apacheIdle", label: "Idle" },
    ],
    optional: true,
  },
  {
    title: "Apache requests per minute",
    series: [{ key: "apacheRequests", label: "Requests" }],
    optional: true,
  },
];

export function ServerOverviewPage() {
  const server = useCurrentServer();
  const time = useTimeRange();
  const { data, error, isPending } = useMetrics(server.pid, time.range);

  if (!server.latest) return <CredentialsHint server={server} />;

  const summary = data?.summary;

  return (
    <>
      <TimeRangeBar time={time} />
      <ErrorMessage error={error} />
      {isPending && <Loading />}

      {data && summary && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              icon={RadioIcon}
              label="Reports received"
              value={`${formatNumber(summary.coverage)}%`}
              hint={`${formatNumber(summary.reports)} of ${formatNumber(summary.expected)} expected`}
            />
            <StatTile
              icon={CpuIcon}
              label="CPU average"
              value={formatPercent(summary.cpuAverage)}
              hint={`Peak ${formatPercent(summary.cpuPeak)}`}
            />
            <StatTile
              icon={MemoryStickIcon}
              label="Memory average"
              value={formatPercent(summary.memAverage)}
              hint={`Peak ${formatPercent(summary.memPeak)}`}
            />
            <StatTile
              icon={HardDriveIcon}
              label="Fullest disk"
              value={formatPercent(summary.diskPeak)}
              hint={server.latest ? "Highest in this range" : undefined}
            />
            <StatTile
              icon={GaugeIcon}
              label="Load average"
              value={
                summary.loadAverage === null ? "–" : formatNumber(summary.loadAverage)
              }
              hint={
                summary.loadPeak === null
                  ? undefined
                  : `Peak ${formatNumber(summary.loadPeak)}`
              }
            />
            <StatTile
              icon={FileWarningIcon}
              label="File changes"
              value={formatNumber(summary.fileEvents)}
            />
            <StatTile
              icon={TriangleAlertIcon}
              label="Reports with failed services"
              value={formatNumber(summary.reportsWithFailures)}
            />
            <StatTile
              icon={TriangleAlertIcon}
              label="Open alerts now"
              value={server.openAlerts}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            {CHARTS.filter(
              (chart) =>
                !chart.optional ||
                data.points.some((point) =>
                  chart.series.some((s) => point[s.key] !== null),
                ),
            ).map(({ optional: _optional, ...chart }) => (
              <MetricChart
                key={chart.title}
                {...chart}
                points={data.points}
                bucketSeconds={data.bucketSeconds}
                range={time.range}
              />
            ))}
          </div>
        </>
      )}

      <h2 className="pt-2 font-medium">
        Latest report{" "}
        <span className="text-sm font-normal text-muted-foreground">
          {formatDateTime(server.latest.collectedAt)}
        </span>
      </h2>
      <ReportView payload={server.latest.payload} />
    </>
  );
}
