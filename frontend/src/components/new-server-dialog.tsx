import type { FormEvent } from "react";
import { useNavigate } from "react-router";
import { ApiError } from "@/api/client";
import { useCreateServer } from "@/api/server-queries";
import { ErrorMessage, Field, Spinner } from "@/components/common";
import { CredentialsBlock } from "@/components/credentials";
import { SidePanel } from "@/components/side-panel";
import { Button } from "@/components/ui/button";

export function NewServerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const create = useCreateServer();
  const fields = create.error instanceof ApiError ? create.error.fields : {};
  const created = create.data;

  const close = (next: boolean) => {
    // Closing now would lose the credentials that are on their way.
    if (!next && create.isPending) return;
    if (!next) create.reset();
    onOpenChange(next);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    create.mutate({
      name: String(data.get("name")),
      hostname: String(data.get("hostname")),
      ipAddress: String(data.get("ipAddress")),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  };

  return (
    <SidePanel
      open={open}
      onOpenChange={close}
      title={created ? `${created.server.name} added` : "Add a server"}
      description={
        created
          ? "Four steps on the server, and reports start arriving."
          : "A server has its own members, and can host several projects."
      }
      // A stray click or Escape must not throw away credentials.
      locked={Boolean(created)}
      wide={Boolean(created)}
    >
      {created ? (
        <>
          <CredentialsBlock credentials={created.credentials} />
          <Button
            className="w-full"
            onClick={() => {
              close(false);
              navigate(`/servers/${created.server.pid}`);
            }}
          >
            I have saved the keys
          </Button>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field
            label="Name"
            name="name"
            placeholder="web-1"
            error={fields.name}
            autoFocus
          />
          <Field
            label="Hostname (optional)"
            name="hostname"
            placeholder="web-1.example.com"
            error={fields.hostname}
          />
          <Field
            label="IP address (optional)"
            name="ipAddress"
            placeholder="203.0.113.10"
            error={fields.ipAddress}
          />
          {!Object.keys(fields).length && <ErrorMessage error={create.error} />}
          <Button type="submit" className="w-full" disabled={create.isPending}>
            {create.isPending && <Spinner />}
            Add server
          </Button>
        </form>
      )}
    </SidePanel>
  );
}
