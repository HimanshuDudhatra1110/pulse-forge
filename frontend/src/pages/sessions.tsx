import { LaptopIcon, SmartphoneIcon, TabletIcon } from "lucide-react";

import { useRevokeSession, useSessions } from "@/api/queries";
import { ConfirmAction, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, timeAgo } from "@/lib/format";

const ICONS: Record<string, typeof LaptopIcon> = {
  mobile: SmartphoneIcon,
  tablet: TabletIcon,
};

export function SessionsPage() {
  const { data: sessions, isPending, error } = useSessions();
  const revoke = useRevokeSession();

  return (
    <>
      <PageHeader
        title="Signed-in devices"
        description="Log out any device you do not recognise. It takes effect at once."
      />

      {isPending && <Loading />}
      <ErrorMessage error={error ?? revoke.error} />

      {sessions && (
        <Card className="py-0">
          <ul className="divide-y">
            {sessions.map((session) => {
              const Icon = ICONS[session.device.type] ?? LaptopIcon;
              const name = `${session.device.browser} on ${session.device.os}`;

              return (
                <li key={session.pid} className="flex flex-wrap items-center gap-4 p-4">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {name}
                      {session.current && <Badge>This device</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      IP {session.lastIp || "unknown"} · signed in{" "}
                      {formatDate(session.createdAt)} · last active{" "}
                      {timeAgo(session.lastUsedAt)}
                    </p>
                  </div>
                  <ConfirmAction
                    trigger={
                      <Button variant="outline" size="sm" aria-label={`Log out ${name}`}>
                        Log out
                      </Button>
                    }
                    title={`Log out ${name}?`}
                    description={
                      session.current
                        ? "This is the device you are using now. You will need to sign in again."
                        : "That device will need to sign in again."
                    }
                    confirmLabel="Log out"
                    onConfirm={() => revoke.mutate(session)}
                  />
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <p className="text-sm text-muted-foreground">
        “Last active” updates when a device renews its access, so it can be a few hours
        behind.
      </p>
    </>
  );
}
