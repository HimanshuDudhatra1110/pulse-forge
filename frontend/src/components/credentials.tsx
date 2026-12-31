import {
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useState } from "react";

import { useServer } from "@/api/server-queries";
import type { Credentials } from "@/api/server-types";
import { CodeBlock } from "@/components/code-block";
import { Spinner } from "@/components/common";
import {
  AgentDownloads,
  InstallStep,
  PACKAGES,
  Step,
  settingsFile,
  writeSettings,
} from "@/components/setup-steps";
import { Button } from "@/components/ui/button";

// Only the two values that change, so the rest of the server's file stays.
const replaceKeys = (c: Credentials) =>
  `sudo sed -i -e 's|^API_TOKEN=.*|API_TOKEN="${c.apiToken}"|' -e 's|^APP_SECRET=.*|APP_SECRET="${c.appSecret}"|' /etc/server-monitor.env
sudo systemctl restart server-monitor`;

const download = (credentials: Credentials) => {
  const url = URL.createObjectURL(
    new Blob([settingsFile(credentials)], { type: "text/plain" }),
  );
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download: "server-monitor.env",
  });
  link.click();
  URL.revokeObjectURL(url);
};

// The last step ticks itself once the agent has been heard from.
function ConnectionStep({ serverId }: { serverId: string }) {
  const { data: server } = useServer(serverId);
  const connected = Boolean(server?.lastSeenAt);

  return (
    <Step number={4} title="Check the connection" done={connected}>
      {connected ? (
        <p
          className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm"
          role="status"
        >
          Report received. This server is connected.
        </p>
      ) : (
        <>
          <p
            className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground"
            role="status"
          >
            <Spinner />
            Waiting for the first report, about a minute after the agent starts.
          </p>
          <p className="text-xs text-muted-foreground">
            Nothing arriving? Run <code>sudo journalctl -u server-monitor -n 30</code> on
            the server.
          </p>
        </>
      )}
    </Step>
  );
}

// The agent's setup, shown only straight after the credentials are made.
export function CredentialsBlock({
  credentials,
  replacing = false,
}: {
  credentials: Credentials;
  // New keys for an agent that is already installed.
  replacing?: boolean;
}) {
  const [shown, setShown] = useState(false);
  const command = replacing ? replaceKeys(credentials) : writeSettings(credentials);
  const onScreen = shown
    ? command
    : command
        .replaceAll(credentials.apiToken, "••••••••••••••••")
        .replaceAll(credentials.appSecret, "••••••••••••••••");
  const reveal = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-7 text-xs"
      onClick={() => setShown(!shown)}
    >
      {shown ? <EyeOffIcon /> : <EyeIcon />}
      {shown ? "Hide keys" : "Show keys"}
    </Button>
  );

  return (
    <div className="min-w-0 space-y-5">
      {!credentials.endpoint.startsWith("https://") && (
        <div className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="space-y-1">
            <p className="font-medium">A real server cannot reach PulseForge yet</p>
            <p className="text-muted-foreground">
              The agent only sends over HTTPS, and this address is{" "}
              <code className="break-all">{new URL(credentials.endpoint).origin}</code>.
              Set <code>PUBLIC_API_URL</code> in the backend to your public https address,
              then make new credentials.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
        <p className="flex items-center gap-2 text-sm">
          <KeyRoundIcon className="size-4 shrink-0" />
          The keys are shown only once.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => download(credentials)}
        >
          <DownloadIcon />
          Download settings file
        </Button>
      </div>

      {replacing ? (
        <CodeBlock
          title="Run on the server"
          value={command}
          display={onScreen}
          actions={reveal}
        />
      ) : (
        <ol>
          <Step number={1} title="Install what the agent needs">
            <CodeBlock title="Ubuntu terminal" value={PACKAGES} />
          </Step>
          <Step number={2} title="Save this server's settings">
            <CodeBlock
              title="Writes /etc/server-monitor.env"
              value={command}
              display={onScreen}
              actions={reveal}
            />
            <p className="text-xs text-muted-foreground">
              Change <code>PROJECT_DIRS</code> to the folders you want watched.
            </p>
          </Step>
          <InstallStep endpoint={credentials.endpoint} />
          <ConnectionStep serverId={credentials.serverId} />
        </ol>
      )}

      <AgentDownloads />
    </div>
  );
}
