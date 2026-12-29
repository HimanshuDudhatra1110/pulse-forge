import { gunzipSync } from "node:zlib";
import { env } from "../config/env.js";
import AppError from "../errors/AppError.js";
import type { Server } from "../models/server.model.js";
import type { ServerRole } from "../models/serverMember.model.js";
import { closeAlertStates, countOpenAlerts } from "../repositories/alert.repository.js";
import {
  listProjectsOnServer,
  removeProjectFromServer,
  setProjectServer,
} from "../repositories/project.repository.js";
import { findLatestReport, reportTrends } from "../repositories/report.repository.js";
import {
  countServersForUser,
  createServerWithOwner,
  deleteServer,
  findServerMembership,
  listServersForUser,
  type ServerChanges,
  updateServer,
} from "../repositories/server.repository.js";
import { countFileEventsSince } from "../repositories/serverEvent.repository.js";
import { findUserByPid } from "../repositories/user.repository.js";
import { serverHealth } from "../utils/health.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { createApiSecret, createApiToken, sealSecret, sha256 } from "../utils/secrets.js";
import { requireOwner } from "./project.service.js";

const TREND_SLOTS = 48;
const DAY = 24 * 60 * 60 * 1000;

// Every server action starts here. Outsiders are told the server does not exist.
export const requireServerMember = async (userPid: string, serverPid: string) => {
  const membership = await findServerMembership(userPid, serverPid);
  if (!membership) throw new AppError(404, "NOT_FOUND", "Server not found");
  return membership;
};

export const requireServerOwner = async (userPid: string, serverPid: string) => {
  const membership = await requireServerMember(userPid, serverPid);

  if (membership.role !== "owner") {
    throw new AppError(403, "FORBIDDEN", "Only a server owner can do this");
  }

  return membership;
};

export const agentEndpoint = (serverPid: string) =>
  `${(env.PUBLIC_API_URL ?? env.CLIENT_URL).replace(/\/$/, "")}/api/v1/ingest/${serverPid}`;

// What the API shows about a server: no numeric id and no credentials.
const toPublicServer = (server: Server, role: ServerRole) => ({
  pid: server.pid,
  name: server.name,
  role,
  hostname: server.hostname,
  ipAddress: server.ipAddress,
  description: server.description,
  status: server.status,
  timezone: server.timezone,
  alertEmails: server.alertEmails,
  health: serverHealth(server),
  lastSeenAt: server.lastSeenAt,
  agentHostname: server.agentHostname,
  os: server.os,
  kernel: server.kernel,
  cpuCores: server.cpuCores,
  uptimeSeconds: server.uptimeSeconds,
  cpu: server.lastCpu,
  mem: server.lastMem,
  disk: server.lastDisk,
  createdAt: server.createdAt,
});

export const getServers = async (userPid: string, page: Page) => {
  const rows = await listServersForUser(userPid, toWindow(page));
  const meta = pageMeta(await countServersForUser(userPid), page);
  if (!rows.length) return { servers: [], ...meta };

  const ids = rows.map((row) => row.server.id);
  const since = new Date(Date.now() - DAY);
  const [open, trends, files] = await Promise.all([
    countOpenAlerts(ids),
    reportTrends(ids, since),
    countFileEventsSince(ids, since),
  ]);

  const servers = rows.map(({ server, role }) => {
    const cpu: (number | null)[] = Array(TREND_SLOTS).fill(null);
    const mem: (number | null)[] = Array(TREND_SLOTS).fill(null);

    for (const point of trends) {
      if (point.serverId !== server.id) continue;
      if (point.slot < 0 || point.slot >= TREND_SLOTS) continue;
      cpu[point.slot] = point.cpu;
      mem[point.slot] = point.mem;
    }

    return {
      ...toPublicServer(server, role),
      openAlerts: open.find((o) => o.serverId === server.id)?.total ?? 0,
      fileChanges: files.find((f) => f.serverId === server.id)?.total ?? 0,
      trend: { cpu, mem },
    };
  });

  return { servers, ...meta };
};

export const readPayload = (gz: Buffer): Record<string, unknown> =>
  JSON.parse(gunzipSync(gz).toString("utf8"));

export const getServer = async (userPid: string, serverPid: string) => {
  const { server, role } = await requireServerMember(userPid, serverPid);
  const [latest, projects, open] = await Promise.all([
    findLatestReport(server.id),
    listProjectsOnServer(server.id),
    countOpenAlerts([server.id]),
  ]);

  return {
    ...toPublicServer(server, role),
    endpoint: agentEndpoint(server.pid),
    projects,
    openAlerts: open[0]?.total ?? 0,
    latest: latest
      ? {
          pid: latest.pid,
          collectedAt: latest.collectedAt,
          payload: readPayload(latest.payloadGz),
        }
      : null,
  };
};

// The agent's credentials, shown once: the database cannot give them back.
const newCredentials = () => {
  const apiToken = createApiToken();
  const appSecret = createApiSecret();

  return {
    shown: { apiToken, appSecret },
    stored: { apiTokenHash: sha256(apiToken), apiSecret: sealSecret(appSecret) },
  };
};

const withAddress = (
  serverPid: string,
  shown: { apiToken: string; appSecret: string },
) => ({
  serverId: serverPid,
  endpoint: agentEndpoint(serverPid),
  ...shown,
});

export interface ServerDetails {
  name: string;
  hostname?: string | null | undefined;
  ipAddress?: string | null | undefined;
  description?: string | null | undefined;
  timezone?: string | undefined;
}

export const createServer = async (userPid: string, details: ServerDetails) => {
  const user = await findUserByPid(userPid);

  if (!user) {
    throw new AppError(401, "SESSION_ENDED", "User no longer exists", "login");
  }

  const { shown, stored } = newCredentials();
  const serverPid = await createServerWithOwner(
    {
      name: details.name,
      hostname: details.hostname ?? null,
      ipAddress: details.ipAddress ?? null,
      description: details.description ?? null,
      timezone: details.timezone ?? "UTC",
      alertEmails: [user.email],
      ...stored,
    },
    user.id,
  );

  return {
    server: await getServer(userPid, serverPid),
    credentials: withAddress(serverPid, shown),
  };
};

export const editServer = async (
  userPid: string,
  serverPid: string,
  changes: ServerChanges,
) => {
  const { server } = await requireServerOwner(userPid, serverPid);

  // An update with no columns is an error to the database.
  if (Object.keys(changes).length) {
    const disabling = changes.status === "disabled" && server.status !== "disabled";
    await updateServer(
      server.id,
      disabling ? { ...changes, alertState: "ok", downSince: null } : changes,
    );
    // Nothing checks a disabled server, so nothing would ever close these.
    if (disabling) await closeAlertStates(server.id);
  }

  return getServer(userPid, serverPid);
};

export const removeServer = async (userPid: string, serverPid: string) => {
  const { server } = await requireServerOwner(userPid, serverPid);
  await deleteServer(server.id);
};

// Replaces both values; the old ones stop working at once.
export const rotateCredentials = async (userPid: string, serverPid: string) => {
  const { server } = await requireServerOwner(userPid, serverPid);
  const { shown, stored } = newCredentials();
  await updateServer(server.id, stored);
  return withAddress(server.pid, shown);
};

// Linking needs ownership of both sides. Project members learn nothing about
// the server from it; server members see the project's name.
export const linkProject = async (
  userPid: string,
  serverPid: string,
  projectPid: string,
) => {
  const { server } = await requireServerOwner(userPid, serverPid);
  const { projectId } = await requireOwner(userPid, projectPid);
  await setProjectServer(projectId, server.id);
  return listProjectsOnServer(server.id);
};

export const unlinkProject = async (
  userPid: string,
  serverPid: string,
  projectPid: string,
) => {
  const { server } = await requireServerOwner(userPid, serverPid);

  if (!(await removeProjectFromServer(projectPid, server.id))) {
    throw new AppError(404, "NOT_FOUND", "That project is not on this server");
  }
};
