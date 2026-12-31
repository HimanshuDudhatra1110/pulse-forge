import {
  type AlertContext,
  type EmailType,
  getRule,
  type RuleKey,
  resolveRule,
} from "../alerts/rules.js";
import {
  accountVariables,
  commonVariables,
  type EmailServer,
  expiryVariables,
  inviteVariables,
  monitorVariables,
  noDataVariables,
  ruleVariables,
  type Variables,
} from "./variables.js";

// Example values for previews and test emails, built by the same code as the
// real emails.
const ago = (seconds: number) => new Date(Date.now() - seconds * 1000);

const sampleServer = (): EmailServer => ({
  pid: "a1b2c3d4",
  name: "web-1",
  hostname: "web-1.example.com",
  ipAddress: "203.0.113.10",
  timezone: "UTC",
  lastSeenAt: ago(720),
  downSince: ago(540),
});

const sampleContext = (key: RuleKey, type: EmailType): AlertContext => {
  const rule = getRule(key);
  const settings = resolveRule(key);
  const recovered = type === "recovery";
  const limit = settings.threshold;
  const context: AlertContext = {
    duration: settings.duration || 5,
    repeat: settings.repeat || 60,
    since: ago(1800),
    lastedSeconds: recovered ? 1800 : 0,
  };

  if (rule.kind === "threshold") {
    context.threshold = limit;
    context.value = recovered ? limit * 0.6 : Math.min(rule.max ?? 100, limit * 1.05 + 1);
  }
  if (rule.kind === "levels") {
    context.threshold = limit;
    context.value = recovered ? limit * 0.6 : limit * 1.1;
    context.level = "warning";
    if (key === "load_avg") {
      context.cores = 2;
      context.load = context.value * 2;
    } else {
      context.mount = "/";
    }
  }
  if (rule.kind === "event") context.boot = ago(300);
  if (key === "file_changes") {
    context.count = 2;
    context.events = 3;
    context.files = [
      { path: "/var/www/app/index.php", events: ["MODIFY"], time: ago(120) },
      { path: "/var/www/app/new-file.php", events: ["CREATE"], time: ago(30) },
    ];
  }
  if (key === "ssh_login") {
    context.count = 2;
    context.noun = "login";
    context.logins = [
      {
        username: "ubuntu",
        sourceIp: "203.0.113.45",
        sourcePort: 54994,
        authMethod: "publickey",
        loginAt: ago(120),
      },
      {
        username: "deploy",
        sourceIp: "198.51.100.7",
        sourcePort: 41822,
        authMethod: "password",
        loginAt: ago(400),
      },
    ];
  }

  return context;
};

export const sampleVariables = (event: string, rule: RuleKey | ""): Variables => {
  if (event === "layout") return commonVariables();
  if (event === "test_email") {
    return {
      requested_by: "Platform admin",
      time: new Date().toUTCString(),
      ...commonVariables(),
    };
  }

  if (event === "account_invite") {
    return inviteVariables("Ada", "the project Shop", "https://example.com/link", 7);
  }
  if (event.startsWith("account_")) {
    return accountVariables("Ada", "https://example.com/link", 1);
  }
  if (event === "monitor_expiry") {
    return expiryVariables(
      {
        pid: "m1n2o3p4",
        name: "Orders API",
        kind: "http",
        url: "https://api.example.com/health",
      },
      { pid: "p1q2r3s4", name: "Shop" },
      { what: "SSL certificate", expires: new Date(Date.now() + 604_800_000), days: 7 },
    );
  }
  if (event.startsWith("monitor_")) {
    return monitorVariables(
      {
        pid: "m1n2o3p4",
        name: "Orders API",
        kind: "http",
        url: "https://api.example.com/health",
      },
      { pid: "p1q2r3s4", name: "Shop" },
      {
        cause: "Answered with status 500",
        since: ago(900),
        lastedSeconds: event === "monitor_recovery" ? 840 : 0,
      },
    );
  }

  const server = sampleServer();
  if (event.startsWith("server_")) {
    const type = event.slice("server_".length) as "down" | "reminder" | "recovery";
    return { ...commonVariables(), ...noDataVariables(server, type, 720, 10) };
  }

  const type = event.slice("rule_".length) as EmailType;
  const key = rule || "cpu_usage";
  return {
    ...commonVariables(),
    ...ruleVariables(server, key, type, sampleContext(key, type)),
  };
};
