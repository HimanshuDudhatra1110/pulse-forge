import { PlusIcon, XIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { ApiError } from "@/api/client";
import { useProjects } from "@/api/queries";
import {
  useDeleteServer,
  useLinkProject,
  useRotateCredentials,
  useUnlinkProject,
  useUpdateServer,
} from "@/api/server-queries";
import { ConfirmAction, ErrorMessage, Field, Spinner } from "@/components/common";
import { CredentialsBlock } from "@/components/credentials";
import { MaintenanceSection } from "@/components/maintenance-section";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentServer } from "@/layouts/server-layout";

const TIME_ZONES = [
  "UTC",
  ...Intl.supportedValuesOf("timeZone").filter((z) => z !== "UTC"),
];

function Details() {
  const server = useCurrentServer();
  const update = useUpdateServer(server.pid);
  const isOwner = server.role === "owner";
  const fields = update.error instanceof ApiError ? update.error.fields : {};
  const emailError = Object.entries(fields).find(([key]) =>
    key.startsWith("alertEmails"),
  )?.[1];
  const [timezone, setTimezone] = useState(server.timezone);
  const [active, setActive] = useState(server.status === "active");
  const zones = TIME_ZONES.includes(server.timezone)
    ? TIME_ZONES
    : [server.timezone, ...TIME_ZONES];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");

    update.mutate({
      name: value("name"),
      hostname: value("hostname"),
      ipAddress: value("ipAddress"),
      description: value("description"),
      timezone,
      status: active ? "active" : "disabled",
      alertEmails: value("alertEmails")
        .split(/[\s,;]+/)
        .filter(Boolean),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">General</CardTitle>
        {!isOwner && <CardDescription>Only owners can change these.</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={submit} noValidate>
          <fieldset disabled={!isOwner} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Name"
                name="name"
                defaultValue={server.name}
                error={fields.name}
              />
              <Field
                label="Hostname"
                name="hostname"
                defaultValue={server.hostname ?? ""}
                error={fields.hostname}
              />
              <Field
                label="IP address"
                name="ipAddress"
                defaultValue={server.ipAddress ?? ""}
                error={fields.ipAddress}
              />
              <div className="space-y-2">
                <Label htmlFor="timezone">Time zone for alert emails</Label>
                <Select value={timezone} onValueChange={setTimezone} disabled={!isOwner}>
                  <SelectTrigger id="timezone" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {zones.map((zone) => (
                      <SelectItem key={zone} value={zone}>
                        {zone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Field
              label="Description"
              name="description"
              defaultValue={server.description ?? ""}
              error={fields.description}
            />
            <div className="space-y-2">
              <Label htmlFor="alertEmails">Alert emails go to</Label>
              <Textarea
                id="alertEmails"
                name="alertEmails"
                rows={3}
                defaultValue={server.alertEmails.join("\n")}
                placeholder="One address per line, up to 10"
                aria-invalid={Boolean(emailError)}
              />
              {emailError && <p className="text-sm text-destructive">{emailError}</p>}
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Switch
                aria-label="Monitoring on"
                checked={active}
                onCheckedChange={setActive}
                disabled={!isOwner}
              />
              <span>
                Monitoring on
                <span className="block text-sm text-muted-foreground">
                  When off, reports are thrown away and no alerts are sent.
                </span>
              </span>
            </div>
            {isOwner && (
              <div className="flex items-center gap-3">
                <Button type="submit" disabled={update.isPending}>
                  {update.isPending && <Spinner />}
                  Save
                </Button>
                <span className="text-sm text-muted-foreground" role="status">
                  {update.isSuccess && "Saved"}
                </span>
              </div>
            )}
          </fieldset>
        </form>
        {!Object.keys(fields).length && <ErrorMessage error={update.error} />}
      </CardContent>
    </Card>
  );
}

function LinkedProjects() {
  const server = useCurrentServer();
  const { data: projects = [] } = useProjects();
  const link = useLinkProject(server.pid);
  const unlink = useUnlinkProject(server.pid);
  const isOwner = server.role === "owner";
  const available = projects.filter(
    (p) => p.role === "owner" && !server.projects.some((linked) => linked.pid === p.pid),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Projects on this server</CardTitle>
        <CardDescription>
          A server can host several projects; a project runs on one server. Linking a
          project that already runs elsewhere moves it here. It gives its members no
          access.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {server.projects.length === 0 && (
            <p className="text-sm text-muted-foreground">No project linked yet.</p>
          )}
          {server.projects.map((project) => (
            <Badge key={project.pid} variant="secondary" className="gap-1 py-1">
              {project.name}
              {isOwner && (
                <button
                  type="button"
                  className="rounded-full p-0.5 hover:bg-background"
                  aria-label={`Remove ${project.name} from this server`}
                  onClick={() => unlink.mutate(project.pid)}
                >
                  <XIcon className="size-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
        {isOwner && available.length > 0 && (
          // Choosing a project adds it; the box then goes back to the prompt.
          <Select value="" onValueChange={(projectPid) => link.mutate(projectPid)}>
            <SelectTrigger className="w-64" aria-label="Add a project">
              <PlusIcon />
              <SelectValue placeholder="Add a project you own" />
            </SelectTrigger>
            <SelectContent>
              {available.map((project) => (
                <SelectItem key={project.pid} value={project.pid}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <ErrorMessage error={link.error ?? unlink.error} />
      </CardContent>
    </Card>
  );
}

function AgentCredentials() {
  const server = useCurrentServer();
  const rotate = useRotateCredentials(server.pid);
  const isOwner = server.role === "owner";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Agent</CardTitle>
        <CardDescription>
          The token and secret are shown only when they are made.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm">
          Endpoint{" "}
          <code className="break-all text-muted-foreground">{server.endpoint}</code>
        </p>
        <ErrorMessage error={rotate.error} />
        {isOwner && (
          <ConfirmAction
            trigger={
              <Button variant="outline" disabled={rotate.isPending}>
                {rotate.isPending && <Spinner />}
                Make new credentials
              </Button>
            }
            title="Make new credentials?"
            description="The current token and secret stop working at once. The agent stops reporting until you give it the new ones."
            confirmLabel="Replace them"
            onConfirm={() => rotate.mutate()}
          />
        )}
      </CardContent>
      <SidePanel
        open={Boolean(rotate.data)}
        onOpenChange={(open) => !open && rotate.reset()}
        title="New credentials"
        description="The old keys no longer work."
        locked
        wide
      >
        {rotate.data && <CredentialsBlock credentials={rotate.data} replacing />}
        <Button className="w-full" onClick={() => rotate.reset()}>
          I have saved the keys
        </Button>
      </SidePanel>
    </Card>
  );
}

export function ServerSettingsPage() {
  const server = useCurrentServer();
  const remove = useDeleteServer(server.pid);
  const navigate = useNavigate();

  return (
    <>
      {/* Remounts when another server is chosen, so the form starts afresh. */}
      <Details key={server.pid} />
      <LinkedProjects />
      <AgentCredentials />
      <MaintenanceSection
        base={`/servers/${server.pid}`}
        canManage={server.role === "owner"}
      />

      {server.role === "owner" && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base">Delete server</CardTitle>
            <CardDescription>
              Removes the server and all its history. This cannot be undone.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ErrorMessage error={remove.error} />
            <ConfirmAction
              trigger={
                <Button variant="destructive" disabled={remove.isPending}>
                  Delete server
                </Button>
              }
              title={`Delete ${server.name}?`}
              description="Reports, file changes, logins and alerts of this server are deleted for every member."
              confirmLabel="Delete"
              onConfirm={() =>
                remove.mutate(undefined, { onSuccess: () => navigate("/servers") })
              }
            />
          </CardContent>
        </Card>
      )}
    </>
  );
}
