import { FileClockIcon } from "lucide-react";
import { useState } from "react";
import { useReportPayload, useReports } from "@/api/server-queries";
import { EmptyState, ErrorMessage, Loading } from "@/components/common";
import { CopyButton } from "@/components/copy-button";
import { DataTable } from "@/components/data-table";
import { Filter, TimeRangeBar, toFirstPage } from "@/components/list-controls";
import { ReportView } from "@/components/report-view";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTimeRange } from "@/hooks/use-time-range";
import { useCurrentServer } from "@/layouts/server-layout";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/format";

function Entry({
  serverPid,
  reportPid,
  onClose,
}: {
  serverPid: string;
  reportPid: string;
  onClose: () => void;
}) {
  const { data, error, isPending } = useReportPayload(serverPid, reportPid);
  const [raw, setRaw] = useState(false);
  const json = data ? JSON.stringify(data, null, 2) : "";

  return (
    <SidePanel
      open
      wide
      onOpenChange={(open) => !open && onClose()}
      title="Report"
      description={<span className="break-all">{reportPid}</span>}
    >
      <ErrorMessage error={error} />
      {isPending && <Loading />}
      {data && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setRaw(!raw)}>
              {raw ? "Show summary" : "Show raw data"}
            </Button>
            <CopyButton value={json} label="Copy JSON" />
          </div>
          {raw ? (
            <pre className="min-w-0 overflow-x-auto rounded-md border bg-muted p-3 text-xs">
              {json}
            </pre>
          ) : (
            <ReportView payload={data} />
          )}
        </>
      )}
    </SidePanel>
  );
}

export function ServerEntriesPage() {
  const server = useCurrentServer();
  const time = useTimeRange();
  const [flag, setFlag] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, isPending } = useReports(server.pid, time.range, flag, page);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TimeRangeBar time={{ ...time, change: toFirstPage(time.change, setPage) }} />
        <Filter
          label="Show"
          value={flag}
          onChange={toFirstPage(setFlag, setPage)}
          options={{
            files: "With file changes",
            ssh: "With SSH logins",
            issues: "With failed services",
          }}
        />
      </div>
      <ErrorMessage error={error} />
      {isPending && <Loading />}

      {data?.total === 0 && (
        <EmptyState
          art="records"
          icon={FileClockIcon}
          title="No reports here"
          description="Nothing arrived in this time range. Try a longer one, or check the Setup tab."
        />
      )}

      {data && data.total > 0 && (
        <DataTable
          rows={data.rows}
          rowKey={(row) => row.pid}
          empty="No reports in this range"
          paging={{ ...data, noun: "report", onPage: setPage }}
          columns={[
            { header: "Time", cell: (row) => formatDateTime(row.collectedAt) },
            { header: "CPU", align: "right", cell: (row) => formatPercent(row.cpuUsage) },
            {
              header: "Memory",
              align: "right",
              cell: (row) => formatPercent(row.memUsedPct),
            },
            {
              header: "Disk",
              align: "right",
              cell: (row) => (
                <span title={row.diskMaxMount ?? undefined}>
                  {formatPercent(row.diskMaxPct)}
                </span>
              ),
            },
            {
              header: "Load",
              align: "right",
              cell: (row) => (row.load1 === null ? "–" : formatNumber(row.load1)),
            },
            {
              header: "Req/min",
              align: "right",
              cell: (row) =>
                row.apacheReqPerMin === null ? "–" : formatNumber(row.apacheReqPerMin),
            },
            {
              header: "Notes",
              cell: (row) => (
                <div className="flex gap-1.5">
                  {row.fileEventCount > 0 && (
                    <Badge variant="outline">{row.fileEventCount} files</Badge>
                  )}
                  {row.sshLoginCount > 0 && (
                    <Badge variant="outline">{row.sshLoginCount} SSH</Badge>
                  )}
                  {row.failedServices && (
                    <Badge variant="destructive" title={row.failedServices}>
                      Failed service
                    </Badge>
                  )}
                </div>
              ),
            },
            {
              header: "Open",
              hideHeader: true,
              align: "right",
              cell: (row) => (
                <Button variant="ghost" size="sm" onClick={() => setOpen(row.pid)}>
                  View
                </Button>
              ),
            },
          ]}
        />
      )}

      {open && (
        <Entry serverPid={server.pid} reportPid={open} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
