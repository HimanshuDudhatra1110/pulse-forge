import { type FormEvent, useState } from "react";

import { ApiError } from "@/api/client";
import { useAlertRules, useSaveAlertRules } from "@/api/server-queries";
import type { AlertRule, RuleField, RuleValues } from "@/api/server-types";
import { ErrorMessage, Loading, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useCurrentServer } from "@/layouts/server-layout";

type Values = AlertRule["defaults"];
type NumberField = Exclude<RuleField, "recovery">;

const effective = (rule: AlertRule): Values => {
  const values = { ...rule.defaults };
  for (const [key, value] of Object.entries(rule.choices)) {
    if (value !== null && value !== undefined) Object.assign(values, { [key]: value });
  }
  return values;
};

// Only what differs from the default is saved, so a server follows later
// changes to the defaults it never touched.
const changed = (rule: AlertRule, values: Values): RuleValues =>
  Object.fromEntries(
    ["enabled" as const, ...rule.fields].map((key) => [
      key,
      values[key] === rule.defaults[key] ? null : values[key],
    ]),
  );

const fieldText = (rule: AlertRule, field: NumberField) => {
  const labels: Record<NumberField, string> = {
    threshold: "Alert at",
    thresholdCrit: "Critical at",
    duration: rule.kind === "condition" ? "For at least" : "Over the last",
    repeat: "Remind every",
    repeatCrit: "Remind (critical)",
  };
  const unit =
    field === "threshold" || field === "thresholdCrit"
      ? (rule.unit?.trim() ?? "")
      : "minutes";

  return { label: rule.labels?.[field] ?? labels[field], unit };
};

function RuleRow({
  rule,
  values,
  errors,
  disabled,
  reveal,
  onChange,
}: {
  // Keeps the fields of a switched-off rule in view when one was refused.
  reveal: boolean;
  rule: AlertRule;
  values: Values;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (values: Values) => void;
}) {
  const id = `rule-${rule.key}`;
  const numbers = rule.fields.filter((f): f is NumberField => f !== "recovery");
  const hasReminder = numbers.includes("repeat") && rule.kind !== "batch";

  return (
    <li className="space-y-3 py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p id={`${id}-name`} className="text-sm font-medium">
            {rule.label}
          </p>
          <p className="text-sm text-muted-foreground">{rule.summary}</p>
        </div>
        <Switch
          aria-labelledby={`${id}-name`}
          checked={values.enabled}
          disabled={disabled}
          onCheckedChange={(enabled) => onChange({ ...values, enabled })}
        />
      </div>

      {(values.enabled || reveal) && (
        <div className="space-y-3 rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">
            {rule.tip}
            {hasReminder && " A reminder time of 0 sends no reminders."}
          </p>
          {/* The same columns in every rule, so the boxes line up down the page. */}
          <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {numbers.map((field) => {
              const { label, unit } = fieldText(rule, field);
              const error =
                errors[`rules.${rule.key}.${field}`] ?? errors[`${rule.key}.${field}`];

              return (
                <div key={field} className="space-y-1.5">
                  <Label htmlFor={`${id}-${field}`} className="text-xs">
                    {label}
                  </Label>
                  <div className="relative">
                    <Input
                      id={`${id}-${field}`}
                      type="number"
                      step="any"
                      className="h-10 bg-background pr-20"
                      value={Number.isNaN(values[field]) ? "" : values[field]}
                      disabled={disabled}
                      aria-invalid={Boolean(error)}
                      onChange={(e) =>
                        onChange({ ...values, [field]: e.target.valueAsNumber })
                      }
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                      {unit}
                    </span>
                  </div>
                  {error && <p className="text-xs text-destructive">{error}</p>}
                </div>
              );
            })}
            {rule.fields.includes("recovery") && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium">When it recovers</p>
                <div className="flex h-10 items-center justify-between gap-2 rounded-md border bg-background px-3 text-sm">
                  Send an email
                  <Switch
                    aria-label="Send an email"
                    checked={values.recovery}
                    disabled={disabled}
                    onCheckedChange={(recovery) => onChange({ ...values, recovery })}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function RulesForm({ rules }: { rules: AlertRule[] }) {
  const server = useCurrentServer();
  const save = useSaveAlertRules(server.pid);
  const isOwner = server.role === "owner";
  const [values, setValues] = useState<Record<string, Values>>(() =>
    Object.fromEntries(rules.map((rule) => [rule.key, effective(rule)])),
  );
  const [refused, setRefused] = useState<Set<string>>(new Set());
  const errors = save.error instanceof ApiError ? save.error.fields : {};
  const groups = [...new Set(rules.map((rule) => rule.group))];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const filled = rules.map((rule) => {
      const own = { ...(values[rule.key] ?? rule.defaults) };
      // An emptied box means "use the default".
      for (const field of rule.fields) {
        if (field !== "recovery" && Number.isNaN(own[field]))
          own[field] = rule.defaults[field];
      }
      return { rule, own };
    });

    setValues(Object.fromEntries(filled.map(({ rule, own }) => [rule.key, own])));
    save.mutate(
      Object.fromEntries(filled.map(({ rule, own }) => [rule.key, changed(rule, own)])),
      {
        onError: (error) => {
          if (!(error instanceof ApiError)) return;
          const keys = Object.keys(error.fields).map(
            (field) => field.replace(/^rules\./, "").split(".")[0] ?? "",
          );
          setRefused((current) => new Set([...current, ...keys]));
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {groups.map((group) => (
        <Card key={group} className="gap-0">
          <CardHeader>
            <CardTitle className="text-base">{group}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {rules
                .filter((rule) => rule.group === group)
                .map((rule) => (
                  <RuleRow
                    key={rule.key}
                    rule={rule}
                    values={values[rule.key] ?? rule.defaults}
                    errors={errors}
                    reveal={refused.has(rule.key)}
                    disabled={!isOwner}
                    onChange={(next) => {
                      save.reset();
                      setValues((current) => ({ ...current, [rule.key]: next }));
                    }}
                  />
                ))}
            </ul>
          </CardContent>
        </Card>
      ))}

      {isOwner && (
        <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 border-t bg-background px-1 py-3">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending && <Spinner />}
            Save alert settings
          </Button>
          <span className="text-sm text-muted-foreground" role="status">
            {save.isSuccess && "Saved"}
            {Object.keys(errors).length > 0 && "Check the highlighted values."}
          </span>
        </div>
      )}
      {!Object.keys(errors).length && <ErrorMessage error={save.error} />}
    </form>
  );
}

export function ServerAlertSettingsPage() {
  const server = useCurrentServer();
  const { data: rules, error, isPending } = useAlertRules(server.pid);

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Every alert is off until you switch it on. Emails go to{" "}
        {server.alertEmails.join(", ") || "nobody yet: add an address in Settings"}.
        {server.role !== "owner" && " Only owners can change these."}
      </p>
      <ErrorMessage error={error} />
      {isPending && <Loading />}
      {rules && <RulesForm key={server.pid} rules={rules} />}
    </>
  );
}
