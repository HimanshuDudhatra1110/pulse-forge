import {
  boolean,
  double,
  int,
  mysqlTable,
  primaryKey,
  varchar,
} from "drizzle-orm/mysql-core";
import { reference } from "./columns.js";
import { servers } from "./server.model.js";

// A server's own choices for one alert rule. Null means "use the default".
export const serverAlertRules = mysqlTable(
  "server_alert_rules",
  {
    serverId: reference("server_id").references(() => servers.id, {
      onDelete: "cascade",
    }),
    rule: varchar("rule", { length: 40 }).notNull(),
    enabled: boolean("enabled"),
    threshold: double("threshold"),
    duration: int("duration_min"),
    repeat: int("repeat_min"),
    thresholdCrit: double("threshold_crit"),
    repeatCrit: int("repeat_crit_min"),
    recovery: boolean("notify_recovery"),
  },
  (table) => [primaryKey({ columns: [table.serverId, table.rule] })],
);

export type AlertRuleSetting = typeof serverAlertRules.$inferSelect;
