import { MailIcon, SendIcon, XIcon } from "lucide-react";
import { useState } from "react";

import {
  useCancelInvitation,
  useInvitations,
  useResendInvitation,
} from "@/api/people-queries";
import { ConfirmAction, ErrorMessage } from "@/components/common";
import { InvitePanel } from "@/components/invite-panel";
import { Pager } from "@/components/list-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate } from "@/lib/format";

// Invited people who have not signed up yet. Nothing shows when there are none.
export function PendingInvitations({ base }: { base: string }) {
  const [page, setPage] = useState(1);
  const { data, error } = useInvitations(base, page, true);
  const resend = useResendInvitation(base);
  const cancel = useCancelInvitation(base);

  if (!data?.total) return <ErrorMessage error={error} />;

  return (
    <section className="space-y-3">
      <h2 className="font-medium">Waiting to join ({data.total})</h2>
      <InvitePanel invitation={resend.data?.invitation} onClose={resend.reset} />
      <ErrorMessage error={resend.error ?? cancel.error} />
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {data.invitations.map((invitation) => (
            <li
              key={invitation.pid}
              className="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
                <MailIcon className="size-4 text-muted-foreground" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{invitation.email}</p>
                <p className="text-xs text-muted-foreground">
                  Invited by {invitation.invitedBy} ·{" "}
                  {invitation.expired ? "expired" : "expires"}{" "}
                  {formatDate(invitation.expiresAt)}
                </p>
              </div>
              <Badge variant="secondary">{invitation.role}</Badge>
              {invitation.expired && <Badge variant="outline">Expired</Badge>}
              <Button
                variant="outline"
                size="sm"
                disabled={resend.isPending}
                onClick={() => resend.mutate(invitation.pid)}
              >
                <SendIcon />
                Send again
              </Button>
              <ConfirmAction
                trigger={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Cancel the invitation to ${invitation.email}`}
                  >
                    <XIcon />
                  </Button>
                }
                title="Cancel this invitation?"
                description={`The link sent to ${invitation.email} will stop working.`}
                confirmLabel="Cancel invitation"
                onConfirm={() => cancel.mutate(invitation.pid)}
              />
            </li>
          ))}
        </ul>
      </Card>
      <Pager {...data} noun="invitation" onPage={setPage} hideWhenOnePage />
    </section>
  );
}
