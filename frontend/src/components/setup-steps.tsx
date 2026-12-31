// The agent's setup commands, shared by the "server added" panel and the
// server's Setup tab. agent/SETUP.md says the same as a document.

import { CheckIcon, DownloadIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { Credentials } from "@/api/server-types";
import { CodeBlock } from "@/components/code-block";
import { Button } from "@/components/ui/button";

export const PACKAGES = `sudo apt update
sudo apt install -y jq sqlite3 inotify-tools curl iproute2 python3-cryptography`;

// `origin` is the address the server reaches PulseForge at.
export const installCommands = (
  origin: string,
) => `sudo curl -fsSL ${origin}/api/v1/agent/script -o /usr/local/sbin/server-monitor.sh
sudo chmod 700 /usr/local/sbin/server-monitor.sh
sudo tee /etc/systemd/system/server-monitor.service >/dev/null <<'EOF'
[Unit]
Description=PulseForge server agent
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/sbin/server-monitor.sh
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now server-monitor`;

export const settingsFile = (c: Credentials, folders = "PROJECT_DIRS=(/var/www/html)") =>
  [
    `API_ENDPOINT="${c.endpoint}"`,
    `API_TOKEN="${c.apiToken}"`,
    `APP_SECRET="${c.appSecret}"`,
    `SERVER_ID="${c.serverId}"`,
    "# Folders to watch for file changes",
    folders,
    "",
  ].join("\n");

export const writeSettings = (c: Credentials, folders?: string) =>
  `sudo tee /etc/server-monitor.env >/dev/null <<'EOF'
${settingsFile(c, folders)}EOF
sudo chmod 600 /etc/server-monitor.env`;

export function AgentDownloads() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" size="sm">
        <a href="/api/v1/agent/script" download>
          <DownloadIcon />
          Download agent script
        </a>
      </Button>
      <Button asChild variant="outline" size="sm">
        <a href="/api/v1/agent/guide" download>
          <DownloadIcon />
          Download setup guide
        </a>
      </Button>
    </div>
  );
}

export function Step({
  number,
  title,
  done = false,
  children,
}: {
  number: number;
  title: string;
  done?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="group relative pb-6 pl-10 last:pb-0">
      {/* Joins the numbers into one line. */}
      <span className="absolute top-8 bottom-1 left-3.5 w-px bg-border group-last:hidden" />
      <span className="absolute top-0 left-0 flex size-7 items-center justify-center rounded-full border bg-background text-xs font-semibold">
        {done ? <CheckIcon className="size-4 text-primary" /> : number}
      </span>
      <div className="min-w-0 space-y-2">
        <h3 className="pt-1 text-sm font-medium">{title}</h3>
        {children}
      </div>
    </li>
  );
}

export function InstallStep({ endpoint }: { endpoint: string }) {
  return (
    <Step number={3} title="Install and start the agent">
      <CodeBlock
        title="Downloads the script and runs it as a service"
        value={installCommands(new URL(endpoint).origin)}
      />
    </Step>
  );
}
