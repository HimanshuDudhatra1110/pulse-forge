import { type FormEvent, useState } from "react";

import { ApiError } from "@/api/client";
import { useChangePassword } from "@/api/queries";
import { ErrorMessage, Field, Spinner } from "@/components/common";
import { SidePanel } from "@/components/side-panel";
import { Button } from "@/components/ui/button";

export function ChangePasswordPanel({ onClose }: { onClose: () => void }) {
  const change = useChangePassword();
  const [mismatch, setMismatch] = useState(false);
  const fields = change.error instanceof ApiError ? change.error.fields : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const newPassword = String(data.get("newPassword"));
    const differs = newPassword !== String(data.get("repeat"));

    setMismatch(differs);
    if (differs) return;
    change.mutate({
      currentPassword: String(data.get("currentPassword")),
      newPassword,
    });
  };

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && !change.isPending && onClose()}
      title="Change password"
      description="Your other devices are signed out. This one stays signed in."
    >
      {change.isSuccess ? (
        <>
          <p className="text-sm" role="status">
            Your password is changed.
          </p>
          <Button className="w-full" onClick={onClose}>
            Done
          </Button>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field
            label="Current password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            error={fields.currentPassword}
            autoFocus
          />
          <Field
            label="New password (at least 8 characters)"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            error={fields.newPassword}
          />
          <Field
            label="New password again"
            name="repeat"
            type="password"
            autoComplete="new-password"
            error={mismatch ? "The two new passwords differ" : undefined}
          />
          {!Object.keys(fields).length && <ErrorMessage error={change.error} />}
          <Button type="submit" className="w-full" disabled={change.isPending}>
            {change.isPending && <Spinner />}
            Change password
          </Button>
        </form>
      )}
    </SidePanel>
  );
}
