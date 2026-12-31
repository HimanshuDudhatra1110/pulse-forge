import { useState } from "react";
import { useAlert } from "@/api/server-queries";
import type { AlertRow } from "@/api/server-types";
import { ErrorMessage, Loading } from "@/components/common";
import { DataTable } from "@/components/data-table";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

const TYPE = {
  down: "Down",
  reminder: "Reminder",
  recovery: "Recovered",
  alert: "Alert",
};
const STATUS = {
  pending: "Waiting to send",
  sent: "Email sent",
  failed: "Email failed",
  skipped: "Not emailed",
};

// The email exactly as written, in a frame that can run nothing.
export function EmailFrame({ html, title }: { html: string; title: string }) {
  return (
    <iframe
      title={title}
      sandbox=""
      srcDoc={html}
      className="h-[55vh] w-full rounded-md border bg-white"
    />
  );
}

function AlertDetail({ alert, onClose }: { alert: AlertRow; onClose: () => void }) {
  const { data, error, isPending } = useAlert(alert.pid);

  return (
    <SidePanel
      open
      wide
      onOpenChange={(open) => !open && onClose()}
      title={alert.subject}
      description={`${alert.sourceName} · ${formatDateTime(alert.createdAt)} · ${
        alert.recipients.join(", ") || "no recipients"
      }`}
    >
      {alert.error && <p className="text-sm text-muted-foreground">{alert.error}</p>}
      <ErrorMessage error={error} />
      {isPending && <Loading />}
      {data?.body && <EmailFrame html={data.body} title={alert.subject} />}
    </SidePanel>
  );
}

export function AlertList({
  alerts,
  paging,
}: {
  alerts: AlertRow[];
  // Left out for a short preview, which has no pages.
  paging?: {
    page: number;
    pages: number;
    total: number;
    perPage: number;
    onPage: (page: number) => void;
  };
}) {
  const [open, setOpen] = useState<AlertRow | null>(null);

  return (
    <>
      <DataTable
        rows={alerts}
        rowKey={(alert) => alert.pid}
        empty="No alerts"
        paging={paging && { ...paging, noun: "alert" }}
        columns={[
          {
            header: "Type",
            cell: (alert) => (
              <Badge
                variant={
                  alert.type === "recovery"
                    ? "secondary"
                    : alert.type === "reminder"
                      ? "outline"
                      : "destructive"
                }
              >
                {TYPE[alert.type]}
              </Badge>
            ),
          },
          {
            header: "Subject",
            className: "whitespace-normal font-medium",
            cell: (alert) => alert.subject,
          },
          { header: "Source", cell: (alert) => alert.sourceName },
          { header: "Time", cell: (alert) => formatDateTime(alert.createdAt) },
          { header: "Email", cell: (alert) => STATUS[alert.status] },
          {
            header: "Open",
            hideHeader: true,
            align: "right",
            cell: (alert) => (
              <Button variant="ghost" size="sm" onClick={() => setOpen(alert)}>
                View
              </Button>
            ),
          },
        ]}
      />
      {open && <AlertDetail alert={open} onClose={() => setOpen(null)} />}
    </>
  );
}
