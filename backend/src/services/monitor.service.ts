import { env } from "../config/env.js";
import type { Server } from "../models/server.model.js";
import { listAllRuleSettings, pruneAlerts } from "../repositories/alert.repository.js";
import { findOpenWindow } from "../repositories/maintenance.repository.js";
import { pruneMonitorHistory } from "../repositories/monitor.repository.js";
import { pruneServerData } from "../repositories/report.repository.js";
import { listActiveServers, updateServer } from "../repositories/server.repository.js";
import { pruneUserTokens } from "../repositories/userToken.repository.js";
import { offlineAfterMs } from "../utils/health.js";
import { evaluateServer } from "./alerts/engine.js";
import { type ResolvedRule, resolveRule, type StoredChoices } from "./alerts/rules.js";
import { notifyNoData } from "./notifier.service.js";

// "No data": one email when a server goes silent, reminders, then one when it
// is back.
const checkSilence = async (server: Server, settings: ResolvedRule, now: Date) => {
  // Switched off: no emails, and an open incident is closed silently.
  if (!settings.enabled) {
    if (server.alertState === "down") {
      await updateServer(server.id, { alertState: "ok", downSince: null });
    }
    return;
  }

  // Servers that never reported are measured from when they were added.
  const heardAt = server.lastSeenAt ?? server.createdAt;
  const silent = (now.getTime() - heardAt.getTime()) / 1000;

  if (silent >= settings.duration * 60) {
    if (server.alertState !== "down") {
      await updateServer(server.id, {
        alertState: "down",
        downSince: heardAt,
        lastAlertAt: now,
      });
      const gone = { ...server, downSince: heardAt };
      await notifyNoData(gone, "down", silent, settings.duration);
    } else if (
      settings.repeat > 0 &&
      server.lastAlertAt &&
      now.getTime() - server.lastAlertAt.getTime() >= settings.repeat * 60_000
    ) {
      await updateServer(server.id, { lastAlertAt: now });
      await notifyNoData(server, "reminder", silent, settings.duration);
    }
  } else if (server.alertState === "down") {
    const lasted = server.downSince
      ? (now.getTime() - server.downSince.getTime()) / 1000
      : 0;
    await updateServer(server.id, {
      alertState: "ok",
      downSince: null,
      lastAlertAt: now,
    });
    if (settings.recovery) {
      await notifyNoData(server, "recovery", lasted, settings.duration);
    }
  }
};

export const checkServers = async (now = new Date()) => {
  const [servers, stored] = await Promise.all([
    listActiveServers(),
    listAllRuleSettings(),
  ]);
  const choices = new Map<number, Map<string, StoredChoices>>();
  for (const row of stored) {
    const byRule = choices.get(row.serverId) ?? new Map<string, StoredChoices>();
    choices.set(row.serverId, byRule.set(row.rule, row));
  }

  for (const server of servers) {
    const own = choices.get(server.id) ?? new Map<string, StoredChoices>();

    try {
      // Planned work: nothing is judged until it is over.
      if (await findOpenWindow({ serverId: server.id }, now)) continue;

      await checkSilence(server, resolveRule("no_data", own.get("no_data")), now);

      // A silent server is covered by "no data"; its other alerts keep their state.
      const heard = server.lastSeenAt?.getTime() ?? 0;
      if (now.getTime() - heard < offlineAfterMs) await evaluateServer(server, own, now);
    } catch (error) {
      // One server's problem must not stop the others.
      console.error(`Checking server ${server.pid} failed.`, error);
    }
  }
};

export const pruneHistory = async (now = new Date()) => {
  const before = new Date(
    now.getTime() - env.REPORT_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );
  await pruneServerData(before);
  await pruneAlerts(before);
  await pruneUserTokens(now);
};

const INCIDENT_DAYS = 90;

export const pruneMonitors = async (now = new Date()) => {
  const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  await pruneMonitorHistory(daysAgo(env.REPORT_RETENTION_DAYS), daysAgo(INCIDENT_DAYS));
};
