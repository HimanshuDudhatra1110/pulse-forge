import { timingSafeEqual } from "node:crypto";
import { gzipSync } from "node:zlib";

import type { Server } from "../models/server.model.js";
import {
  findPreviousCounters,
  reportExists,
  storeReport,
} from "../repositories/report.repository.js";
import {
  findServerByPid,
  type ServerChanges,
  updateServer,
} from "../repositories/server.repository.js";
import {
  isObject,
  readFileMonitor,
  readMetrics,
  readSshLogins,
  readTime,
  small,
  text,
} from "../utils/agent-payload.js";
import { duplicateKey } from "../utils/db-errors.js";
import { createPid } from "../utils/pid.js";
import { decryptReport, openSecret, sha256 } from "../utils/secrets.js";

// The window a report's timestamp may be off by. Older ones are not stored
// (replays); ones a little ahead are refused until the time arrives.
const MAX_AGE = 24 * 60 * 60 * 1000;
const MAX_AHEAD = 10 * 60 * 1000;
const RATE_GAP_SECONDS = 15 * 60;

// The answers the agent already understands.
export interface IngestAnswer {
  status: number;
  body: {
    ok: boolean;
    error?: string;
    detail?: string;
    discarded?: string;
    duplicate?: boolean;
    server_time?: number;
  };
}

const refuse = (status: number, error: string, detail?: string): IngestAnswer => ({
  status,
  body: { ok: false, error, ...(detail && { detail }) },
});

const serverTime = () => Math.floor(Date.now() / 1000);

const accept = (duplicate: boolean): IngestAnswer => ({
  status: 200,
  body: { ok: true, duplicate, server_time: serverTime() },
});

// A report that can never be stored is acknowledged, so the agent drops it. The
// agent sends its oldest report first and retries it until it gets a 2xx, so
// refusing one of these would block every later report for good.
export const discard = (reason: string, detail?: string): IngestAnswer => ({
  status: 200,
  body: {
    ok: true,
    discarded: reason,
    ...(detail && { detail }),
    server_time: serverTime(),
  },
});

const sameToken = (token: string, hash: string) =>
  timingSafeEqual(Buffer.from(sha256(token), "hex"), Buffer.from(hash, "hex"));

const store = async (
  server: Server,
  payload: Record<string, unknown>,
  ip: string,
): Promise<IngestAnswer> => {
  const now = new Date();
  const collectedAt = readTime(payload.timestamp);

  if (!collectedAt) {
    return discard(
      "invalid_payload",
      '"timestamp" is required (ISO 8601 or unix epoch).',
    );
  }

  const age = now.getTime() - collectedAt.getTime();
  if (age > MAX_AGE || age < -MAX_AGE) {
    return discard(
      "outside_time_window",
      '"timestamp" is more than 24 hours off. Check the clock on the server.',
    );
  }
  // These two can still be fixed while the agent holds on to the report.
  if (payload.server_id !== server.pid) {
    return refuse(422, "invalid_payload", '"server_id" does not match the URL.');
  }
  if (age < -MAX_AHEAD) {
    return refuse(
      422,
      "invalid_payload",
      '"timestamp" is more than 10 minutes ahead. Check the clock on the server.',
    );
  }

  const given = payload.report_id;
  const reportPid =
    typeof given === "string" && /^[A-Za-z0-9._-]{8,64}$/.test(given)
      ? given
      : createPid(24);

  // A retry or replay is acknowledged but changes nothing.
  if (await reportExists(server.id, reportPid)) return accept(true);

  const metrics = readMetrics(payload);
  const files = readFileMonitor(payload, collectedAt);
  const logins = readSshLogins(payload, collectedAt);

  // Rates come from the counters of the previous report.
  const previous = await findPreviousCounters(server.id, collectedAt);
  const seconds = previous
    ? (collectedAt.getTime() - previous.collectedAt.getTime()) / 1000
    : 0;
  const rate = (current: number | null, before: number | null | undefined) =>
    seconds > 0 &&
    seconds <= RATE_GAP_SECONDS &&
    current !== null &&
    before !== null &&
    before !== undefined &&
    current >= before
      ? Number(((current - before) / seconds).toFixed(2))
      : null;
  const requests = rate(metrics.apacheTotalAccesses, previous?.apacheTotalAccesses);

  const always: ServerChanges = { lastSeenAt: now, lastIp: ip };
  // Remembered for the "MySQL not responding" rule.
  if (metrics.mysqlThreadsConnected !== null) always.mysqlSeenAt = now;

  const described = {
    agentHostname: text(payload.hostname, 190),
    os: text(payload.os, 150),
    kernel: text(payload.kernel, 100),
    cpuCores: metrics.cpuCores,
    uptimeSeconds: metrics.uptimeSeconds,
  };
  const current: ServerChanges = {
    // Keep the old description when a report leaves it out.
    ...Object.fromEntries(
      Object.entries(described).filter(([, value]) => value !== null),
    ),
    lastCpu: metrics.cpuUsage,
    lastMem: metrics.memUsedPct,
    lastDisk: metrics.diskMaxPct,
  };

  try {
    await storeReport(
      server.id,
      {
        ...metrics,
        pid: reportPid,
        collectedAt,
        receivedAt: now,
        ip,
        schemaVersion: small(payload.schema_version),
        netRxBps: rate(metrics.netRxBytes, previous?.netRxBytes),
        netTxBps: rate(metrics.netTxBytes, previous?.netTxBytes),
        apacheReqPerMin: requests === null ? null : Number((requests * 60).toFixed(2)),
        fileEventCount: files.fileEventCount,
        fileChanges: files.fileChanges,
        watcherRunning: files.watcherRunning,
        payloadGz: gzipSync(JSON.stringify(payload)),
      },
      files.events,
      logins,
      always,
      current,
    );
  } catch (error) {
    // Lost a race with an identical report.
    if (duplicateKey(error) === "server_reports_server_pid_unique") return accept(true);
    throw error;
  }

  return accept(false);
};

// Checked before the body is read, so only a known agent can make us parse one.
export const authenticateAgent = async (
  serverPid: string,
  token: string,
): Promise<{ server: Server } | { refused: IngestAnswer }> => {
  if (!token) {
    return {
      refused: refuse(
        400,
        "invalid_request",
        'The "Authorization: Bearer <api token>" header is required.',
      ),
    };
  }

  // An unknown server, a wrong token and a wrong secret all look the same.
  const server = await findServerByPid(serverPid);
  if (!server || !sameToken(token, server.apiTokenHash)) {
    return { refused: refuse(401, "unauthorized") };
  }

  return { server };
};

export const ingestReport = async (
  server: Server,
  body: unknown,
  ip: string,
): Promise<IngestAnswer> => {
  const sealed = isObject(body) ? body : {};
  const { iv, tag, data } = sealed;
  if (typeof iv !== "string" || typeof tag !== "string" || typeof data !== "string") {
    return refuse(400, "invalid_request");
  }

  // Nothing in the report is read before it decrypts.
  const plain = decryptReport(openSecret(server.apiSecret), { iv, tag, data });
  if (plain === null) return refuse(401, "unauthorized");

  let payload: unknown;
  try {
    payload = JSON.parse(plain);
  } catch {
    payload = null;
  }

  if (!isObject(payload)) {
    return discard("invalid_payload", "The report is not a JSON object.");
  }

  if (server.status !== "active") {
    // Still heard from, so switching it back on raises no false "no data".
    await updateServer(server.id, { lastSeenAt: new Date(), lastIp: ip });
    return discard("server_disabled", "This server is disabled in PulseForge.");
  }

  return store(server, payload, ip);
};
