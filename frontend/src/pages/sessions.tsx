import { LaptopIcon, SmartphoneIcon, TabletIcon } from "lucide-react";

import { useState } from "react";

import { useRevokeSession, useSessions } from "@/api/queries";
import type { Session } from "@/api/types";
import { ConfirmAction, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, timeAgo } from "@/lib/format";

const ICONS: Record<string, typeof LaptopIcon> = {
  mobile: SmartphoneIcon,
  tablet: TabletIcon,
};

const nameOf = (session: Session) => `${session.device.browser} on ${session.device.os}`;

export function SessionsPage() {
  const [page, setPage] = useState(1);
  const { data, isPending, error } = useSessions(page);
  const revoke = useRevokeSession();

  return (
    <>
      <PageHeader
        title="Signed-in devices"
        description="Log out any device you do not recognise. It takes effect at once."
      />

      {isPending && <Loading />}
      <ErrorMessage error={error ?? revoke.error} />

      {data && (
        <DataTable
          rows={data.sessions}
          rowKey={(session) => session.pid}
          empty="No signed-in devices"
          paging={{ ...data, noun: "device", onPage: setPage }}
          columns={[
            {
              header: "Device",
              cell: (session) => {
                const Icon = ICONS[session.device.type] ?? LaptopIcon;
                return (
                  <span className="flex items-center gap-2 font-medium">
                    <Icon className="size-4 text-primary" />
                    {nameOf(session)}
                    {session.current && <Badge>This device</Badge>}
                  </span>
                );
              },
            },
            { header: "IP address", cell: (session) => session.lastIp || "unknown" },
            { header: "Signed in", cell: (session) => formatDate(session.createdAt) },
            { header: "Last active", cell: (session) => timeAgo(session.lastUsedAt) },
            {
              header: "Log out",
              hideHeader: true,
              align: "right",
              cell: (session) => (
                <ConfirmAction
                  trigger={
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Log out ${nameOf(session)}`}
                    >
                      Log out
                    </Button>
                  }
                  title={`Log out ${nameOf(session)}?`}
                  description={
                    session.current
                      ? "This is the device you are using now. You will need to sign in again."
                      : "That device will need to sign in again."
                  }
                  confirmLabel="Log out"
                  onConfirm={() => revoke.mutate(session)}
                />
              ),
            },
          ]}
        />
      )}

      <p className="text-sm text-muted-foreground">
        “Last active” updates when a device renews its access, so it can be a few hours
        behind.
      </p>
    </>
  );
}
