import { cn } from "cn";
import {
  BookOpenIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  DownloadIcon,
  FileTerminalIcon,
  type LucideIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";

import { CodeBlock } from "@/components/code-block";
import { Spinner } from "@/components/common";
import { installCommands, PACKAGES, writeSettings } from "@/components/setup-steps";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCurrentServer } from "@/layouts/server-layout";
import { timeAgo } from "@/lib/format";

const CHECK = `sudo systemctl status server-monitor
sudo journalctl -u server-monitor -n 30`;

const PROBLEMS = [
  ["Invalid APP_SECRET", "Copy the secret again: 64 characters, no spaces."],
  ["Configure HTTPS API_ENDPOINT", "The address must start with https://."],
  ["Missing dependency", "Run step 1 again."],
  ["API returned HTTP 401", "The keys are wrong or were replaced. Make new ones."],
  [
    "Report retained",
    "PulseForge could not be reached. Reports are kept and sent later.",
  ],
] as const;

// Keys are letters and digits; anything else pasted around them is dropped.
const clean = (value: string) => value.replace(/[^\w-]/g, "");

// The settings file is run by Bash, so each folder is quoted.
const foldersLine = (value: string) => {
  const folders = value.split(/[,\n]+/).map((folder) => folder.trim());
  const quoted = folders
    .filter(Boolean)
    .map((folder) => `'${folder.replaceAll("'", "'\\''")}'`);
  return `PROJECT_DIRS=(${quoted.join(" ")})`;
};

function StepCard({
  number,
  title,
  text,
  children,
}: {
  number: number;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Card className="gap-4">
        <CardHeader className="flex items-start gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            {number}
          </span>
          <div className="space-y-0.5">
            <CardTitle className="text-base">{title}</CardTitle>
            <p className="text-sm text-muted-foreground">{text}</p>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">{children}</CardContent>
      </Card>
    </li>
  );
}

function Download({
  href,
  icon: Icon,
  title,
  text,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <a
      href={href}
      download
      className="group flex items-center gap-3 rounded-lg border p-3 transition-colors hover:border-primary/50 hover:bg-accent"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
      <DownloadIcon className="size-4 text-muted-foreground group-hover:text-primary" />
    </a>
  );
}

export function ServerSetupPage() {
  const server = useCurrentServer();
  // Typed or pasted here only to fill the command; never sent anywhere.
  const [token, setToken] = useState("");
  const [secret, setSecret] = useState("");
  const [folders, setFolders] = useState("/var/www/html");

  const command = writeSettings(
    {
      endpoint: server.endpoint,
      serverId: server.pid,
      apiToken: token || "PASTE_THE_TOKEN",
      appSecret: secret || "PASTE_THE_SECRET",
    },
    foldersLine(folders),
  );
  const shown = [token, secret]
    .filter(Boolean)
    .reduce((text, key) => text.replaceAll(key, "••••••••••••••••"), command);
  const connected = Boolean(server.lastSeenAt);
  const secure = server.endpoint.startsWith("https://");

  return (
    <div className="space-y-4">
      {!secure && (
        <div className="flex gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <TriangleAlertIcon className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <p className="font-medium">A real server cannot reach PulseForge yet</p>
            <p className="text-muted-foreground">
              The agent only sends over HTTPS. Set <code>PUBLIC_API_URL</code> in the
              backend to your public https address, then follow these steps.
            </p>
          </div>
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <ol className="min-w-0 space-y-4">
          <StepCard
            number={1}
            title="Install what the agent needs"
            text="Run this once on the Ubuntu server."
          >
            <CodeBlock title="Ubuntu terminal" value={PACKAGES} />
          </StepCard>

          <StepCard
            number={2}
            title="Save this server's settings"
            text="Paste your keys and the command below fills itself in."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="token">API token</Label>
                <Input
                  id="token"
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(event) => setToken(clean(event.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="secret">App secret</Label>
                <Input
                  id="secret"
                  type="password"
                  autoComplete="off"
                  value={secret}
                  onChange={(event) => setSecret(clean(event.target.value))}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="folders">Folders to watch (separate with commas)</Label>
                <Input
                  id="folders"
                  value={folders}
                  onChange={(event) => setFolders(event.target.value)}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              The keys stay in this browser tab. They were shown when the server was
              added.
              {server.role === "owner" && (
                <>
                  {" "}
                  Lost them?{" "}
                  <Link
                    to={`/servers/${server.pid}/settings`}
                    className="text-primary hover:underline"
                  >
                    Make new ones
                  </Link>
                  .
                </>
              )}
            </p>
            <CodeBlock
              title="Writes /etc/server-monitor.env"
              value={command}
              display={shown}
            />
          </StepCard>

          <StepCard
            number={3}
            title="Install and start the agent"
            text="Downloads the script and runs it as a service that starts on boot."
          >
            <CodeBlock
              title="Ubuntu terminal"
              value={installCommands(new URL(server.endpoint).origin)}
            />
          </StepCard>

          <StepCard
            number={4}
            title="Check the connection"
            text="The first report arrives about a minute after the agent starts."
          >
            <CodeBlock title="Ubuntu terminal" value={CHECK} />
          </StepCard>
        </ol>

        <aside className="space-y-4 xl:sticky xl:top-4">
          <Card
            className={cn("py-4", connected && "border-primary/40 bg-primary/10")}
            role="status"
          >
            <CardContent className="flex items-center gap-3">
              {connected ? (
                <CheckCircle2Icon className="size-6 shrink-0 text-primary" />
              ) : (
                <Spinner />
              )}
              <div className="text-sm">
                <p className="font-medium">
                  {connected ? "Agent connected" : "Waiting for the first report"}
                </p>
                <p className="text-muted-foreground">
                  {server.lastSeenAt
                    ? `Last report ${timeAgo(server.lastSeenAt)}`
                    : "This updates by itself."}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-sm">Downloads</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Download
                href="/api/v1/agent/script"
                icon={FileTerminalIcon}
                title="Agent script"
                text="server-monitor.sh"
              />
              <Download
                href="/api/v1/agent/guide"
                icon={BookOpenIcon}
                title="Setup guide"
                text="All settings, MySQL, Apache"
              />
            </CardContent>
          </Card>

          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-sm">If something goes wrong</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {PROBLEMS.map(([message, fix]) => (
                <details key={message} className="group py-2 first:pt-0 last:pb-0">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-sm">
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                    {message}
                  </summary>
                  <p className="pt-1 pl-6 text-sm text-muted-foreground">{fix}</p>
                </details>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
