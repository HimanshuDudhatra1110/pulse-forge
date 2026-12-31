import { CircleHelpIcon, LaptopIcon, SmartphoneIcon, TabletIcon } from "lucide-react";
import { useState } from "react";

import { useRevokeOtherSessions, useRevokeSession, useSessions } from "@/api/queries";
import type { Session } from "@/api/types";
import { ConfirmAction, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { Pager } from "@/components/list-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, timeAgo } from "@/lib/format";

const iconFor = ({ device }: Session) => {
  if (device.type === "mobile") return SmartphoneIcon;
  if (device.type === "tablet") return TabletIcon;
  // A browser that names neither itself nor its system is not surely a computer.
  return device.browser.startsWith("Unknown") ? CircleHelpIcon : LaptopIcon;
};

const nameOf = (session: Session) => `${session.device.browser} on ${session.device.os}`;

const ipOf = (session: Session) => session.lastIp || "unknown";

function LogOut({ session, onConfirm }: { session: Session; onConfirm: () => void }) {
  return (
    <ConfirmAction
      trigger={
        <Button variant="outline" size="sm" aria-label={`Log out ${nameOf(session)}`}>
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
      onConfirm={onConfirm}
    />
  );
}

function CurrentDevice({
  session,
  onLogOut,
}: {
  session: Session;
  onLogOut: () => void;
}) {
  const Icon = iconFor(session);

  return (
    <Card className="gap-0 border-primary/40 bg-primary/5 py-0">
      <div className="flex flex-wrap items-center gap-4 p-4 md:px-6 md:py-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Icon className="size-6" />
        </span>
        <h2 className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-lg font-semibold">
          {nameOf(session)}
          <Badge>This device</Badge>
        </h2>
        <LogOut session={session} onConfirm={onLogOut} />
      </div>
      {/* Even columns across the whole card, so each detail has room. */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-t border-primary/20 p-4 md:px-6 md:py-5 lg:grid-cols-4">
        {[
          ["IP address", ipOf(session)],
          ["Signed in", formatDate(session.createdAt)],
          ["Last active", timeAgo(session.lastUsedAt)],
          ["Stays signed in until", formatDate(session.expiresAt)],
        ].map(([term, value]) => (
          <div key={term} className="space-y-1">
            <dt className="text-sm text-muted-foreground">{term}</dt>
            <dd className="text-base font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function SessionsPage() {
  const [page, setPage] = useState(1);
  const { data, isPending, error } = useSessions(page);
  const revoke = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();

  const current = data?.sessions.find((session) => session.current);
  const others = data?.sessions.filter((session) => !session.current) ?? [];
  const otherTotal = data ? data.total - 1 : 0;

  return (
    <>
      <PageHeader
        title="Signed-in devices"
        description="Log out any device you do not recognise. It takes effect at once."
      />

      {isPending && <Loading />}
      <ErrorMessage error={error ?? revoke.error ?? revokeOthers.error} />

      {current && (
        <CurrentDevice session={current} onLogOut={() => revoke.mutate(current)} />
      )}

      {data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <h2 className="font-medium">Other devices ({otherTotal})</h2>
            {otherTotal > 0 && (
              <ConfirmAction
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive"
                    disabled={revokeOthers.isPending}
                  >
                    Log out all others
                  </Button>
                }
                title="Log out all other devices?"
                description="Every device except this one will need to sign in again."
                confirmLabel="Log out all others"
                onConfirm={() =>
                  revokeOthers.mutate(undefined, { onSuccess: () => setPage(1) })
                }
              />
            )}
          </div>

          <Card className="gap-0 py-0">
            {otherTotal === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                You are not signed in anywhere else.
              </p>
            ) : (
              <ul className="divide-y">
                {others.map((session) => {
                  const Icon = iconFor(session);

                  return (
                    <li key={session.pid} className="flex items-center gap-3 px-4 py-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Icon className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{nameOf(session)}</p>
                        <p className="text-sm text-muted-foreground">
                          {ipOf(session)} · signed in {formatDate(session.createdAt)} ·
                          active {timeAgo(session.lastUsedAt)}
                        </p>
                      </div>
                      <LogOut
                        session={session}
                        onConfirm={() => revoke.mutate(session)}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Pager {...data} noun="device" onPage={setPage} hideWhenOnePage />
        </>
      )}

      <p className="text-sm text-muted-foreground">
        “Last active” updates when a device renews its access, so it can be a few hours
        behind.
      </p>
    </>
  );
}
