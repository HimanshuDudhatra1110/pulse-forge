import { listAlertsForUser } from "../repositories/alert.repository.js";
import {
  countMonitorStates,
  listOpenIncidents,
} from "../repositories/dashboard.repository.js";
import { listServersForUser } from "../repositories/server.repository.js";
import { serverHealth } from "../utils/health.js";

const SHOWN = 10;

// Everything the user can see that needs a look, across projects and servers.
export const getDashboard = async (userPid: string) => {
  const [states, incidents, servers, alerts] = await Promise.all([
    countMonitorStates(userPid),
    listOpenIncidents(userPid, SHOWN),
    listServersForUser(userPid),
    listAlertsForUser(userPid, undefined, { limit: 5, offset: 0 }),
  ]);

  const monitors = { total: 0, up: 0, down: 0, pending: 0, paused: 0 };
  for (const { status, state, total } of states) {
    monitors.total += total;
    monitors[status === "paused" ? "paused" : state] += total;
  }

  return {
    monitors,
    incidents,
    servers: servers.map(({ server }) => ({
      pid: server.pid,
      name: server.name,
      health: serverHealth(server),
      lastSeenAt: server.lastSeenAt,
    })),
    alerts: alerts.rows,
  };
};
