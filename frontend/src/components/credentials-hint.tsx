import { PlugZapIcon } from "lucide-react";
import { Link } from "react-router";

import type { ServerDetail } from "@/api/server-types";
import { EmptyState } from "@/components/common";
import { Button } from "@/components/ui/button";

export function CredentialsHint({ server }: { server: ServerDetail }) {
  return (
    <EmptyState
      art="servers"
      icon={PlugZapIcon}
      title={server.lastSeenAt ? "No recent reports" : "Waiting for the first report"}
      description={
        server.lastSeenAt
          ? "Nothing is left in the history kept for this server. Check that its agent is still running."
          : "Set up the agent on the server with the settings you were shown. It reports once a minute."
      }
    >
      <code className="max-w-full rounded-md border bg-muted px-3 py-1.5 text-xs break-all">
        {server.endpoint}
      </code>
      <Button asChild>
        <Link to="setup">Setup guide and script</Link>
      </Button>
      {server.role === "owner" && (
        <Button asChild variant="outline">
          <Link to="settings">Lost the credentials? Make new ones</Link>
        </Button>
      )}
    </EmptyState>
  );
}
