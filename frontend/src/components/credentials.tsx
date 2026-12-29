import { TriangleAlertIcon } from "lucide-react";

import type { Credentials } from "@/api/server-types";
import { CopyButton } from "@/components/copy-button";

// The agent's settings file, shown only straight after it is made.
export function CredentialsBlock({ credentials }: { credentials: Credentials }) {
  const file = [
    `API_ENDPOINT="${credentials.endpoint}"`,
    `API_TOKEN="${credentials.apiToken}"`,
    `APP_SECRET="${credentials.appSecret}"`,
    `SERVER_ID="${credentials.serverId}"`,
  ].join("\n");

  return (
    <div className="min-w-0 space-y-3">
      <p className="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
        Copy these now. They cannot be shown again; you would have to make new ones.
      </p>
      <p className="text-sm text-muted-foreground">
        Put this in <code>/etc/server-monitor.env</code> on the server, readable by root
        only:
      </p>
      <pre className="overflow-x-auto rounded-md border bg-muted p-3 text-xs">{file}</pre>
      <CopyButton value={`${file}\n`} label="Copy settings" />
      {!credentials.endpoint.startsWith("https://") && (
        <p className="text-sm text-muted-foreground">
          The agent only posts over HTTPS. Set <code>PUBLIC_API_URL</code> on the backend
          to the public https address of this app before connecting a real server.
        </p>
      )}
    </div>
  );
}
