import { useState } from "react";
import { useAlert } from "@/api/server-queries";
import type { AlertRow } from "@/api/server-types";
import { ErrorMessage, Loading } from "@/components/common";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";

const TYPE = {
  down: "Down",
  reminder: "Reminder",
  recovery: "Recovered",
  alert: "Alert",
};
const STATUS = { sent: "Email sent", failed: "Email failed", skipped: "Not emailed" };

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
      description={`${alert.serverName} · ${formatDateTime(alert.createdAt)} · ${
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

export function AlertList({ alerts }: { alerts: AlertRow[] }) {
  const [open, setOpen] = useState<AlertRow | null>(null);

  return (
    <Card className="py-0">
      <ul className="divide-y">
        {alerts.map((alert) => (
          <li key={alert.pid}>
            <button
              type="button"
              className="flex w-full flex-wrap items-center gap-3 p-4 text-left hover:bg-accent/50"
              onClick={() => setOpen(alert)}
            >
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
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {alert.subject}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {alert.serverName} · {formatDateTime(alert.createdAt)}
                </span>
              </span>
              <span className="text-xs text-muted-foreground">
                {STATUS[alert.status]}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && <AlertDetail alert={open} onClose={() => setOpen(null)} />}
    </Card>
  );
}
