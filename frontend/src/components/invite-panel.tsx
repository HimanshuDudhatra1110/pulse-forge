import {
  ClockIcon,
  MailCheckIcon,
  MailIcon,
  MailWarningIcon,
  RefreshCwIcon,
  SendIcon,
  UserPlusIcon,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import type { InviteResult } from "@/api/people-queries";
import { useMe } from "@/api/queries";
import { CopyButton } from "@/components/copy-button";
import { SidePanel } from "@/components/side-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Ready-written drafts in webmail. A `mailto:` link does nothing on a computer
// with no mail app set up, and the page cannot tell.
const drafts = (email: string, link: string, from: string) => {
  const to = encodeURIComponent(email);
  const subject = encodeURIComponent(`${from} invited you to PulseForge`);
  const body = encodeURIComponent(
    `${from} invited you to PulseForge. Create your account with this link (it works for 7 days):\n\n${link}`,
  );

  return [
    {
      name: "Gmail",
      href: `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`,
    },
    {
      name: "Outlook",
      href: `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${subject}&body=${body}`,
    },
  ];
};

// What happened to an invitation just made, and the link when it needs passing on.
export function InvitePanel({
  invitation,
  onClose,
}: {
  invitation: InviteResult | undefined;
  onClose: () => void;
}) {
  const { data: user } = useMe();
  // Kept so the panel does not empty itself while sliding shut.
  const [shown, setShown] = useState(invitation);
  if (invitation && invitation !== shown) setShown(invitation);
  if (!shown) return null;

  const { email, emailSent, link } = shown;
  const state = emailSent
    ? { icon: MailCheckIcon, title: "Invitation sent", text: "Emailed to" }
    : link
      ? { icon: SendIcon, title: "Send them this link", text: "Invitation for" }
      : { icon: MailWarningIcon, title: "The email was not sent", text: "To" };

  return (
    <SidePanel
      open={Boolean(invitation)}
      onOpenChange={(open) => !open && onClose()}
      title="Invitation"
      footer={
        <Button variant="outline" className="w-full" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col items-center gap-4 py-6 text-center" role="status">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary/15 ring-8 ring-primary/5">
          <state.icon className="size-7 text-primary" />
        </span>
        <div className="space-y-1">
          <p className="text-xl font-semibold tracking-tight">{state.title}</p>
          <p className="text-sm break-all text-muted-foreground">
            {state.text} <span className="font-medium text-foreground">{email}</span>
          </p>
        </div>
      </div>

      {link && (
        <div className="space-y-3 rounded-xl border bg-muted/40 p-4">
          <Label htmlFor="invite-link">Invitation link</Label>
          <Input
            id="invite-link"
            className="bg-background font-mono text-xs"
            value={link}
            readOnly
            onFocus={(event) => event.target.select()}
          />
          <CopyButton
            key={link}
            value={link}
            label="Copy link"
            variant="default"
            size="default"
            className="w-full"
            // Otherwise the panel opens with the link selected.
            autoFocus
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {drafts(email, link, user?.name ?? "A teammate").map((draft) => (
              <Button key={draft.name} variant="outline" asChild>
                <a href={draft.href} target="_blank" rel="noreferrer">
                  <MailIcon />
                  Email with {draft.name}
                </a>
              </Button>
            ))}
          </div>
        </div>
      )}

      {(emailSent || link) && (
        <ul className="space-y-3 px-1 text-sm text-muted-foreground">
          {[
            [ClockIcon, "The link works once, for 7 days."],
            [UserPlusIcon, "They choose a password and join."],
            [RefreshCwIcon, "Sending it again makes a new link and stops this one."],
          ].map(([Icon, text]) => (
            <li key={text as string} className="flex items-center gap-3">
              <Icon className="size-4 shrink-0" />
              {text as string}
            </li>
          ))}
        </ul>
      )}

      {!emailSent && (
        <p className="border-t px-1 pt-4 text-xs text-muted-foreground">
          {link
            ? "PulseForge did not email it because no mail server is set up."
            : "Try sending it again, or check the mail settings."}{" "}
          {user?.role === "ADMIN" && (
            <Link to="/admin/email" className="font-medium text-primary underline">
              Email sending settings
            </Link>
          )}
        </p>
      )}
    </SidePanel>
  );
}
