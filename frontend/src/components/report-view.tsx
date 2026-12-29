import type { ReactNode } from "react";

import { Meter } from "@/components/stats";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBytes, formatNumber, formatUptime } from "@/lib/format";

// Shows one report from the agent. Every part is optional and nothing about its
// shape is guaranteed, so each value is checked before use.
type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const object = (value: unknown): Json => (isObject(value) ? value : {});
const list = (value: unknown): Json[] =>
  Array.isArray(value) ? value.filter(isObject) : [];
const number = (value: unknown) => {
  const n = typeof value === "string" && value !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const text = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

const show = (value: unknown, unit = "") => {
  const n = number(value);
  return n === null ? text(value) || "–" : `${formatNumber(n)}${unit}`;
};
const kilobytes = (value: unknown) => {
  const n = number(value);
  return n === null ? "–" : formatBytes(n * 1024);
};
const bytes = (value: unknown) => {
  const n = number(value);
  return n === null ? "–" : formatBytes(n);
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-words text-right tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Rows({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {head.map((label) => (
            <TableHead key={label}>{label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((cells, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the rows of one report never reorder.
          <TableRow key={i}>
            {cells.map((cell, j) => (
              <TableCell key={head[j]} className="max-w-72 truncate">
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const realDisk = (disk: Json) => {
  const device = text(disk.device);
  return device.startsWith("/dev/") && !device.startsWith("/dev/loop");
};

export function ReportView({ payload }: { payload: Json }) {
  const cpu = object(payload.cpu);
  const memory = object(payload.memory);
  const mysql = Object.entries(object(payload.mysql));
  const apache = Object.entries(object(payload.apache));
  const services = Object.entries(object(payload.services));
  const allDisks = list(payload.disks);
  const disks = allDisks.some(realDisk) ? allDisks.filter(realDisk) : allDisks;
  const network = list(payload.network).filter((n) => n.interface !== "lo");
  const git = list(payload.git);
  const ssl = list(payload.ssl);
  const failed = Array.isArray(payload.failed_services)
    ? payload.failed_services.join(", ")
    : text(payload.failed_services);
  const load = Array.isArray(cpu.load_averages)
    ? cpu.load_averages.map((v) => show(v))
    : [];

  const swapTotal = number(memory.swap_total_kb);
  const swapUsed = number(memory.swap_used_kb);

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-2 [&>*]:min-w-0">
      <Section title="System">
        <Facts
          items={[
            ["Hostname", text(payload.hostname) || "–"],
            ["Operating system", text(payload.os) || "–"],
            ["Kernel", text(payload.kernel) || "–"],
            ["Uptime", formatUptime(number(payload.uptime_seconds))],
            ["TCP connections", show(payload.tcp_established)],
            ["Logged-in sessions", show(payload.logged_in_sessions)],
            ["Failed services", failed.trim() || "None"],
          ]}
        />
      </Section>

      <Section title="Processor and memory">
        <Meter
          label="CPU"
          value={number(cpu.usage_pct)}
          detail={`${show(cpu.cores)} cores`}
        />
        <Meter
          label="Memory"
          value={number(memory.used_pct)}
          detail={`${kilobytes(memory.total_kb)} total`}
        />
        {swapTotal !== null && swapTotal > 0 && (
          <Meter
            label="Swap"
            value={
              swapUsed === null ? null : Math.round((swapUsed * 1000) / swapTotal) / 10
            }
            detail={`${kilobytes(swapTotal)} total`}
          />
        )}
        <Facts
          items={[
            ["Load (1, 5, 15 min)", load.join(" · ") || "–"],
            ["I/O wait", show(cpu.iowait_pct, "%")],
          ]}
        />
      </Section>

      {disks.length > 0 && (
        <Section title="Disks">
          {disks.map((disk) => (
            <Meter
              key={text(disk.mount) + text(disk.device)}
              label={text(disk.mount) || text(disk.device)}
              value={number(disk.pct)}
              detail={`${kilobytes(disk.used)} of ${kilobytes(disk.total)}`}
            />
          ))}
        </Section>
      )}

      {services.length > 0 && (
        <Section title="Services">
          <div className="flex flex-wrap gap-2">
            {services.map(([name, state]) => (
              <Badge key={name} variant={state === "active" ? "secondary" : "outline"}>
                <span
                  className={`size-2 rounded-full ${state === "active" ? "bg-emerald-500" : state === "failed" ? "bg-red-500" : "bg-muted-foreground"}`}
                  aria-hidden="true"
                />
                {name}: {text(state)}
              </Badge>
            ))}
          </div>
        </Section>
      )}

      {network.length > 0 && (
        <Section title="Network since boot">
          <Rows
            head={["Interface", "Received", "Sent"]}
            rows={network.map((n) => [text(n.interface), bytes(n.rx), bytes(n.tx)])}
          />
        </Section>
      )}

      {mysql.length > 0 && (
        <Section title="MySQL">
          <Facts
            items={mysql.map(([key, value]) => [key.replaceAll("_", " "), show(value)])}
          />
        </Section>
      )}

      {apache.length > 0 && (
        <Section title="Apache">
          <Facts items={apache.map(([key, value]) => [key, show(value)])} />
        </Section>
      )}

      {git.length > 0 && (
        <Section title="Code on the server">
          <Rows
            head={["Path", "Branch", "Commit", "Changes"]}
            rows={git.map((g) => [
              text(g.path),
              text(g.branch),
              <code key="commit" className="text-xs">
                {text(g.commit).slice(0, 8)}
              </code>,
              text(g.status) || "Clean",
            ])}
          />
        </Section>
      )}

      {ssl.length > 0 && (
        <Section title="SSL certificates">
          <Rows
            head={["Domain", "Expires"]}
            rows={ssl.map((s) => [
              text(s.domain),
              text(s.expiry).replace("notAfter=", "") || "Could not be read",
            ])}
          />
        </Section>
      )}
    </div>
  );
}
