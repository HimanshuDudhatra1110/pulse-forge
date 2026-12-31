// Judges every alert rule of one server. Run by the monitor job once a minute.
//
//   ok -> firing       email "alert"
//   firing -> firing   email "reminder" every `repeat` minutes (0 = never)
//   firing -> ok       email "recovery" if wanted
//
// Disk and load have two levels, warning and critical; going up to critical
// emails at once, dropping back to warning is silent.

import type { AlertState } from "../../models/alertState.model.js";
import type { Server } from "../../models/server.model.js";
import { findAlertStates, saveAlertState } from "../../repositories/alert.repository.js";
import {
  findPayloadsReceivedSince,
  findReportsReceivedSince,
  findSmallestDeliveryLag,
} from "../../repositories/report.repository.js";
import {
  findAcceptedLoginsBetween,
  findFileEventsBetween,
  latestFileEventId,
  summariseSshLoginsAfter,
} from "../../repositories/serverEvent.repository.js";
import { diskUsage } from "../../utils/agent-payload.js";
import { notifyRule } from "../notifier.service.js";
import { readPayload } from "../server.service.js";
import {
  type AlertContext,
  getRule,
  type ResolvedRule,
  type RuleKey,
  resolveRule,
  ruleKeys,
  type StoredChoices,
} from "./rules.js";

type Reading = Awaited<ReturnType<typeof findReportsReceivedSince>>[number];
type State = AlertState["state"];
type Level = "ok" | "warning" | "critical";

// An open alert clears only once the value is this far back under its limit, so
// a value hovering on the limit does not send alert and recovery in turns.
const CLEAR_MARGIN = 0.05;
const clearsBelow = (limit: number) => limit * (1 - CLEAR_MARGIN);

const RANK: Record<Level, number> = { ok: 0, warning: 1, critical: 2 };
const FILES_PER_EMAIL = 100;
const LOGINS_PER_EMAIL = 50;

interface Run {
  server: Server;
  now: Date;
  // Only reports that arrived soon after they were collected.
  reports: Reading[];
  isLive: (report: { collectedAt: Date; receivedAt: Date }) => boolean;
  stateOf: (rule: RuleKey, subject?: string) => AlertState;
  statesOf: (rule: RuleKey) => AlertState[];
}

const open = (state: State) => state !== "ok";

const minutesSince = (time: Date | null, now: Date) =>
  time ? (now.getTime() - time.getTime()) / 60_000 : Number.POSITIVE_INFINITY;

const secondsSince = (time: Date | null, now: Date) =>
  time ? Math.round((now.getTime() - time.getTime()) / 1000) : 0;

// A little slack, so a report that is a few seconds late still counts.
const windowStart = (minutes: number, now: Date) =>
  new Date(now.getTime() - (minutes * 60 + 30) * 1000);

// How many reports are enough to judge a window.
const needed = (minutes: number) => Math.max(1, Math.ceil(minutes * 0.6));

// An agent that was cut off sends its backlog late. Those readings are history,
// not what the server is doing now, so the rules ignore them. A server whose
// clock is behind delivers everything "late" by the same amount, up to an hour
// of which is allowed for.
const LIVE_SLACK = 10 * 60 * 1000;
const MAX_CLOCK_LAG = 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

const liveFilter = (smallestLagSeconds: number) => {
  const clock = Math.min(Math.max(smallestLagSeconds * 1000, 0), MAX_CLOCK_LAG);
  return ({ collectedAt, receivedAt }: { collectedAt: Date; receivedAt: Date }) =>
    receivedAt.getTime() - collectedAt.getTime() <= clock + LIVE_SLACK;
};

const recent = (run: Run, minutes: number) => {
  const cut = windowStart(minutes, run.now);
  return run.reports.filter((r) => r.receivedAt >= cut);
};

const METRICS: Partial<Record<RuleKey, (r: Reading) => number | null>> = {
  cpu_usage: (r) => r.cpuUsage,
  cpu_iowait: (r) => r.cpuIowait,
  memory_used: (r) => r.memUsedPct,
  swap_used: (r) =>
    r.swapTotalKb && r.swapUsedKb !== null ? (r.swapUsedKb * 100) / r.swapTotalKb : null,
  mysql_conn: (r) => r.mysqlConnPct,
};

const CONDITIONS: Partial<Record<RuleKey, (r: Reading, server: Server) => boolean>> = {
  // Had MySQL statistics before and has none now.
  mysql_down: (r, server) =>
    server.mysqlSeenAt !== null && r.mysqlThreadsConnected === null,
  watcher_stopped: (r) => r.watcherRunning === false,
};

// Null when there is too little data to judge.
const judge = (run: Run, key: RuleKey, settings: ResolvedRule, firing: boolean) => {
  const window = recent(run, settings.duration);
  const metric = METRICS[key];

  if (metric) {
    const values = window.map(metric).filter((v) => v !== null);
    if (values.length < needed(settings.duration)) return null;
    const average = values.reduce((sum, v) => sum + v, 0) / values.length;
    const { threshold } = settings;
    return {
      fire: average >= threshold,
      hold: average >= (firing ? clearsBelow(threshold) : threshold),
      value: Number(average.toFixed(2)),
    };
  }

  const bad = CONDITIONS[key];
  const newest = run.reports[0];
  if (!bad || !newest || window.length < needed(settings.duration)) return null;
  return {
    fire: window.every((r) => bad(r, run.server)),
    hold: bad(newest, run.server),
    value: 0,
  };
};

const incident = async (run: Run, key: RuleKey, settings: ResolvedRule) => {
  const state = run.stateOf(key);

  // Switched off during an incident: close it silently.
  if (!settings.enabled) {
    if (open(state.state)) await saveAlertState({ ...state, state: "ok", since: null });
    return;
  }

  const result = judge(run, key, settings, state.state === "firing");
  if (!result) return;

  const context: AlertContext = {
    value: result.value,
    threshold: settings.threshold,
    duration: settings.duration,
    repeat: settings.repeat,
  };
  if (getRule(key).kind === "condition") {
    delete context.value;
    delete context.threshold;
  }
  const { now, server } = run;

  if (state.state !== "firing") {
    if (!result.fire) return;
    await saveAlertState({
      ...state,
      state: "firing",
      since: now,
      lastNotifiedAt: now,
      lastValue: result.value,
    });
    await notifyRule(server, key, "alert", { ...context, since: now });
  } else if (result.hold) {
    if (
      settings.repeat > 0 &&
      minutesSince(state.lastNotifiedAt, now) >= settings.repeat
    ) {
      await saveAlertState({ ...state, lastNotifiedAt: now, lastValue: result.value });
      await notifyRule(server, key, "reminder", { ...context, since: state.since });
    }
  } else {
    await saveAlertState({
      ...state,
      state: "ok",
      since: null,
      lastNotifiedAt: now,
      lastValue: result.value,
    });
    if (settings.recovery) {
      await notifyRule(server, key, "recovery", {
        ...context,
        since: state.since,
        lastedSeconds: secondsSince(state.since, now),
      });
    }
  }
};

// One ok / warning / critical machine for one disk, or for the server's load.
const levelStep = async (
  run: Run,
  key: RuleKey,
  settings: ResolvedRule,
  state: AlertState,
  values: number[], // every report in the window, newest first
  extra: AlertContext,
) => {
  const warning = settings.threshold;
  const critical = Math.max(settings.thresholdCrit, warning);
  const levelOf = (v: number): Level =>
    v >= critical ? "critical" : v >= warning ? "warning" : "ok";

  const newest = values[0] ?? 0;
  const sustained = levelOf(Math.min(...values));
  const before: Level =
    state.state === "warning" || state.state === "critical" ? state.state : "ok";
  // The level the newest value leaves an open alert at.
  const held: Level =
    before === "critical" && newest >= clearsBelow(critical)
      ? "critical"
      : before !== "ok" && newest >= clearsBelow(warning) && newest < critical
        ? "warning"
        : levelOf(newest);
  const { now, server } = run;
  const context = (level: Level): AlertContext => ({
    ...extra,
    value: newest,
    threshold: level === "critical" ? critical : warning,
    duration: settings.duration,
    repeat: level === "critical" ? settings.repeatCrit : settings.repeat,
    level: level === "critical" ? "critical" : "warning",
  });

  if (RANK[sustained] > RANK[before]) {
    const since = before === "ok" ? now : state.since;
    await saveAlertState({
      ...state,
      state: sustained,
      since,
      lastNotifiedAt: now,
      lastValue: newest,
    });
    await notifyRule(server, key, "alert", { ...context(sustained), since });
    return;
  }
  if (before === "ok") return;

  if (held === "ok") {
    await saveAlertState({
      ...state,
      state: "ok",
      since: null,
      lastNotifiedAt: now,
      lastValue: newest,
    });
    if (settings.recovery) {
      await notifyRule(server, key, "recovery", {
        ...context("warning"),
        since: state.since,
        lastedSeconds: secondsSince(state.since, now),
      });
    }
    return;
  }

  // Critical that eased to warning carries on quietly as warning.
  const level = RANK[held] < RANK[before] ? held : before;
  const repeat = level === "critical" ? settings.repeatCrit : settings.repeat;
  const due = repeat > 0 && minutesSince(state.lastNotifiedAt, now) >= repeat;

  await saveAlertState({
    ...state,
    state: level,
    lastValue: newest,
    lastNotifiedAt: due ? now : state.lastNotifiedAt,
  });
  if (due)
    await notifyRule(server, key, "reminder", { ...context(level), since: state.since });
};

const load = async (run: Run, key: RuleKey, settings: ResolvedRule) => {
  const state = run.stateOf(key);
  if (!settings.enabled) {
    if (open(state.state)) await saveAlertState({ ...state, state: "ok", since: null });
    return;
  }

  // Load per core, so one limit fits servers of any size.
  const window = recent(run, settings.duration).flatMap((r) =>
    r.cpuCores && r.load5 !== null ? [{ load: r.load5, cores: r.cpuCores }] : [],
  );
  const newest = window[0];
  if (!newest || window.length < needed(settings.duration)) return;

  await levelStep(
    run,
    key,
    settings,
    state,
    window.map((r) => r.load / r.cores),
    {
      cores: newest.cores,
      load: newest.load,
    },
  );
};

const disks = async (run: Run, key: RuleKey, settings: ResolvedRule) => {
  const states = run.statesOf(key);
  const close = (state: AlertState) =>
    saveAlertState({ ...state, state: "ok", since: null });

  if (!settings.enabled) {
    for (const state of states) if (open(state.state)) await close(state);
    return;
  }

  const rows = (
    await findPayloadsReceivedSince(
      run.server.id,
      windowStart(settings.duration, run.now),
    )
  ).filter(run.isLive);
  const usage = rows.map((row) => diskUsage(readPayload(row.payloadGz)));
  const latest = usage[0];
  if (!latest || usage.length < needed(settings.duration)) return;

  // A disk that is no longer reported.
  for (const state of states) {
    if (open(state.state) && !latest.has(state.subject)) await close(state);
  }

  for (const mount of latest.keys()) {
    const values = usage.flatMap((u) => u.get(mount) ?? []);
    if (values.length < needed(settings.duration)) continue;
    await levelStep(run, key, settings, run.stateOf(key, mount), values, { mount });
  }
};

// The boot time is report time minus uptime; it moving forward is a reboot.
// The marker is kept even while the rule is off.
const reboot = async (run: Run, key: RuleKey, settings: ResolvedRule) => {
  const latest = run.reports[0];
  if (!latest || latest.uptimeSeconds === null) return;

  const state = run.stateOf(key);
  const boot = Math.round(latest.collectedAt.getTime() / 1000) - latest.uptimeSeconds;
  const previous = state.lastValue;
  // The agent's clock and uptime jitter by a few seconds.
  if (previous !== null && Math.abs(boot - previous) <= 120) return;

  const notify = previous !== null && boot > previous && settings.enabled;
  await saveAlertState({
    ...state,
    state: "ok",
    lastValue: boot,
    lastNotifiedAt: notify ? run.now : state.lastNotifiedAt,
  });
  if (notify) {
    const time = new Date(boot * 1000);
    await notifyRule(run.server, key, "alert", { boot: time, since: time });
  }
};

// File changes and SSH logins: what arrived since the last email goes out as
// one list, at most every `repeat` minutes. `lastValue` is the newest id dealt
// with; the first run only sets it, so history is never emailed.
const fileChanges = async (run: Run, key: RuleKey, settings: ResolvedRule) => {
  const state = run.stateOf(key);
  const latestId = await latestFileEventId(run.server.id);
  const marker = state.lastValue;

  if (marker === null || latestId <= marker || !settings.enabled) {
    if (marker === null || latestId > marker) {
      await saveAlertState({ ...state, lastValue: latestId });
    }
    return;
  }
  if (minutesSince(state.lastNotifiedAt, run.now) < settings.repeat) return;

  const rows = await findFileEventsBetween(run.server.id, marker, latestId);
  // One entry per path, newest first.
  const files = new Map<string, { path: string; events: Set<string>; time: Date }>();
  for (const row of rows) {
    const file = files.get(row.path) ?? {
      path: row.path,
      events: new Set(),
      time: row.eventAt,
    };
    file.events.add(row.event);
    files.set(row.path, file);
  }

  await saveAlertState({ ...state, lastNotifiedAt: run.now, lastValue: latestId });
  await notifyRule(run.server, key, "alert", {
    count: files.size,
    events: rows.length,
    files: [...files.values()]
      .slice(0, FILES_PER_EMAIL)
      .map((f) => ({ ...f, events: [...f.events] })),
    truncated: Math.max(0, files.size - FILES_PER_EMAIL),
  });
};

// Only accepted logins are emailed; failed attempts are constant bot noise.
const sshLogins = async (run: Run, key: RuleKey, settings: ResolvedRule) => {
  const state = run.stateOf(key);
  const marker = state.lastValue;
  const { latestId, accepted } = await summariseSshLoginsAfter(
    run.server.id,
    marker ?? 0,
  );

  if (marker === null) {
    await saveAlertState({ ...state, lastValue: latestId });
    return;
  }
  if (!latestId) return;
  if (!settings.enabled || !accepted) {
    await saveAlertState({ ...state, lastValue: latestId });
    return;
  }
  if (minutesSince(state.lastNotifiedAt, run.now) < settings.repeat) return;

  const logins = await findAcceptedLoginsBetween(run.server.id, marker, latestId);
  await saveAlertState({ ...state, lastNotifiedAt: run.now, lastValue: latestId });
  await notifyRule(run.server, key, "alert", {
    count: logins.length,
    noun: "login",
    logins: logins.slice(0, LOGINS_PER_EMAIL),
    truncated: Math.max(0, logins.length - LOGINS_PER_EMAIL),
  });
};

export const evaluateServer = async (
  server: Server,
  choices: Map<string, StoredChoices>,
  now: Date,
) => {
  const settings = new Map(
    ruleKeys.map((key) => [key, resolveRule(key, choices.get(key))]),
  );
  const windows = [...settings.values()].filter((s) => s.enabled).map((s) => s.duration);
  const reports = await findReportsReceivedSince(
    server.id,
    windowStart(Math.max(3, ...windows), now),
  );
  if (!reports.length) return;

  const states = await findAlertStates(server.id);
  const isLive = liveFilter(
    await findSmallestDeliveryLag(server.id, new Date(now.getTime() - DAY)),
  );
  const run: Run = {
    server,
    now,
    reports: reports.filter(isLive),
    isLive,
    statesOf: (rule) => states.filter((s) => s.rule === rule),
    stateOf: (rule, subject = "") =>
      states.find((s) => s.rule === rule && s.subject === subject) ?? {
        serverId: server.id,
        rule,
        subject,
        state: "ok",
        since: null,
        lastNotifiedAt: null,
        lastValue: null,
      },
  };

  for (const [key, rule] of settings) {
    switch (getRule(key).kind) {
      case "event":
        await reboot(run, key, rule);
        break;
      case "batch":
        await (key === "ssh_login" ? sshLogins : fileChanges)(run, key, rule);
        break;
      case "levels":
        await (key === "load_avg" ? load : disks)(run, key, rule);
        break;
      case "nodata": // judged by the monitor job
        break;
      default:
        await incident(run, key, rule);
    }
  }
};
