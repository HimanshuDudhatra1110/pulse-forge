import { z } from "zod";
import AppError from "../errors/AppError.js";
import {
  findAlertForUser,
  findRuleSettings,
  listAlertsForUser,
  replaceRuleSettings,
} from "../repositories/alert.repository.js";
import {
  getRule,
  type RuleKey,
  resolveRule,
  ruleFields,
  ruleKeys,
  type StoredChoices,
} from "./alerts/rules.js";
import { requireServerMember, requireServerOwner } from "./server.service.js";

export type RuleChoices = Partial<Record<RuleKey, StoredChoices>>;

// Each rule with its wording, limits, defaults and the server's own choices.
export const getAlertRules = async (userPid: string, serverPid: string) => {
  const { server } = await requireServerMember(userPid, serverPid);
  const stored = await findRuleSettings(server.id);

  return ruleKeys.map((key) => {
    const {
      headline: _headline,
      lead: _lead,
      defaults: _defaults,
      ...rule
    } = getRule(key);
    const own = stored.find((row) => row.rule === key);
    const {
      serverId: _serverId,
      rule: _rule,
      ...choices
    } = own ?? { serverId: 0, rule: key };

    return {
      key,
      ...rule,
      fields: ruleFields(key),
      defaults: resolveRule(key),
      choices: choices as StoredChoices,
    };
  });
};

const invalid = (rule: string, field: string, message: string) =>
  new z.ZodError([{ code: "custom", path: [rule, field], message, input: undefined }]);

export const saveAlertRules = async (
  userPid: string,
  serverPid: string,
  rules: RuleChoices,
) => {
  const { server } = await requireServerOwner(userPid, serverPid);
  const rows = [];

  for (const key of ruleKeys) {
    const choices = rules[key];
    if (!choices) continue;
    const { min, max } = getRule(key);
    const fields = ruleFields(key);

    for (const field of ["threshold", "thresholdCrit"] as const) {
      const value = choices[field];
      if (
        value != null &&
        ((min !== undefined && value < min) || (max !== undefined && value > max))
      ) {
        throw invalid(key, field, `Use a number from ${min} to ${max}`);
      }
    }

    const effective = resolveRule(key, choices);
    if (
      fields.includes("thresholdCrit") &&
      effective.thresholdCrit <= effective.threshold
    ) {
      throw invalid(
        key,
        "thresholdCrit",
        "The critical limit must be higher than the warning limit",
      );
    }

    // Keep only what this rule uses and the server actually chose.
    const row = {
      enabled: choices.enabled ?? null,
      threshold: fields.includes("threshold") ? (choices.threshold ?? null) : null,
      thresholdCrit: fields.includes("thresholdCrit")
        ? (choices.thresholdCrit ?? null)
        : null,
      duration: fields.includes("duration") ? (choices.duration ?? null) : null,
      repeat: fields.includes("repeat") ? (choices.repeat ?? null) : null,
      repeatCrit: fields.includes("repeatCrit") ? (choices.repeatCrit ?? null) : null,
      recovery: fields.includes("recovery") ? (choices.recovery ?? null) : null,
    };
    if (Object.values(row).some((value) => value !== null)) {
      rows.push({ serverId: server.id, rule: key, ...row });
    }
  }

  await replaceRuleSettings(server.id, rows);
  return getAlertRules(userPid, serverPid);
};

export const getAlerts = async (
  userPid: string,
  serverPid: string | undefined,
  { page, perPage }: { page: number; perPage: number },
) => {
  const { rows, total } = await listAlertsForUser(userPid, serverPid, {
    limit: perPage,
    offset: (page - 1) * perPage,
  });
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / perPage)) };
};

export const getAlert = async (userPid: string, alertPid: string) => {
  const alert = await findAlertForUser(userPid, alertPid);
  if (!alert) throw new AppError(404, "NOT_FOUND", "Alert not found");
  return alert;
};
