import { useState } from "react";
import { useReportPayload, useReports } from "@/api/server-queries";
import { ErrorMessage, Loading } from "@/components/common";
import { CopyButton } from "@/components/copy-button";
import { Filter, Pager, TimeRangeBar, toFirstPage } from "@/components/list-controls";
import { ReportView } from "@/components/report-view";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

      {data && (
        <>
          <Card className="py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead className="text-right">CPU</TableHead>
                  <TableHead className="text-right">Memory</TableHead>
                  <TableHead className="text-right">Disk</TableHead>
                  <TableHead className="text-right">Load</TableHead>
                  <TableHead className="text-right">Req/min</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>
                    <span className="sr-only">Open</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((row) => (
                  <TableRow key={row.pid}>
                    <TableCell className="whitespace-nowrap">
                      {formatDateTime(row.collectedAt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPercent(row.cpuUsage)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPercent(row.memUsedPct)}
                    </TableCell>
                    <TableCell
                      className="text-right tabular-nums"
                      title={row.diskMaxMount ?? undefined}
                    >
                      {formatPercent(row.diskMaxPct)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.load1 === null ? "–" : formatNumber(row.load1)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.apacheReqPerMin === null
                        ? "–"
                        : formatNumber(row.apacheReqPerMin)}
                    </TableCell>
                    <TableCell>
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
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setOpen(row.pid)}>
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {data.total === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No reports in this range
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
          <Pager {...data} noun="report" onPage={setPage} />
        </>
      )}

      {open && (
        <Entry serverPid={server.pid} reportPid={open} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
