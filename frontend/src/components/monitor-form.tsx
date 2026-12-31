import { type FormEvent, useState } from "react";

import { ApiError } from "@/api/client";
import { type Monitor, useSaveMonitor } from "@/api/monitor-queries";
import { ErrorMessage, Field, Spinner } from "@/components/common";
import { SidePanel } from "@/components/side-panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

function Choice({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const CHECK_EVERY: [string, string][] = [
  ["60", "Every minute"],
  ["300", "Every 5 minutes"],
  ["600", "Every 10 minutes"],
  ["900", "Every 15 minutes"],
  ["1800", "Every 30 minutes"],
  ["3600", "Every hour"],
  ["86400", "Once a day"],
];

const UNITS: [string, string][] = [
  ["60", "minutes"],
  ["3600", "hours"],
  ["86400", "days"],
];

const WARN_DAYS = [60, 30, 14, 7, 3, 1];

// Which "days before" to send an email at.
function DayPicker({
  value,
  onChange,
}: {
  value: number[];
  onChange: (days: number[]) => void;
}) {
  // A day set through the API still shows, so it can be taken off.
  const options = [...new Set([...WARN_DAYS, ...value])].sort((a, b) => b - a);

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">Email me this many days before</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((day) => {
          const chosen = value.includes(day);
          return (
            <Button
              key={day}
              type="button"
              size="sm"
              variant={chosen ? "default" : "outline"}
              aria-pressed={chosen}
              onClick={() =>
                onChange(chosen ? value.filter((d) => d !== day) : [...value, day])
              }
            >
              {day === 1 ? "1 day" : `${day} days`}
            </Button>
          );
        })}
      </div>
    </fieldset>
  );
}

// The largest unit that divides the period evenly.
const unitOf = (seconds: number) =>
  seconds % 86_400 === 0 ? 86_400 : seconds % 3600 === 0 ? 3600 : 60;

// Adds a monitor, or edits the one given.
export function MonitorForm({
  project,
  monitor,
  onClose,
}: {
  project: string;
  monitor?: Monitor;
  onClose: () => void;
}) {
  const save = useSaveMonitor(project, monitor?.pid);
  const [kind, setKind] = useState(monitor?.kind ?? "http");
  const [method, setMethod] = useState<string>(monitor?.method ?? "GET");
  const [every, setEvery] = useState(String(monitor?.intervalSeconds ?? 300));
  const [expiry, setExpiry] = useState(monitor?.expiryAlerts ?? true);
  const [days, setDays] = useState(monitor?.expiryDays ?? [30, 14, 7, 1]);
  const period = monitor?.intervalSeconds ?? 86_400;
  const [unit, setUnit] = useState(String(unitOf(period)));
  const fields = save.error instanceof ApiError ? save.error.fields : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const emails = text("alertEmails")
      .split(/[\s,;]+/)
      .filter(Boolean);

    const values =
      kind === "http"
        ? {
            url: text("url"),
            method,
            intervalSeconds: Number(every),
            expectedStatus: text("expectedStatus")
              ? Number(text("expectedStatus"))
              : null,
            keyword: text("keyword") || null,
            timeoutMs: Number(text("timeout")) * 1000,
            failureThreshold: Number(text("failureThreshold")),
            expiryAlerts: expiry,
            // Kept as it was while the warnings are off.
            ...(expiry && { expiryDays: days }),
          }
        : {
            intervalSeconds: Number(text("period")) * Number(unit),
            graceSeconds: Number(text("grace")) * 60,
          };

    save.mutate(
      {
        ...(!monitor && { kind }),
        name: text("name"),
        // A new monitor with no address alerts whoever adds it.
        ...((monitor || emails.length > 0) && { alertEmails: emails }),
        ...values,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      title={monitor ? "Edit monitor" : "New monitor"}
      locked
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {!monitor && (
          <Choice
            label="What to watch"
            value={kind}
            onChange={(value) => setKind(value as Monitor["kind"])}
            options={[
              ["http", "An API or website"],
              ["heartbeat", "A scheduled job"],
            ]}
          />
        )}
        <Field
          label="Name"
          name="name"
          defaultValue={monitor?.name}
          error={fields.name}
          autoFocus
        />

        {kind === "http" ? (
          <>
            <Field
              label="Address"
              name="url"
              type="url"
              placeholder="https://api.example.com/health"
              defaultValue={monitor?.url ?? ""}
              error={fields.url}
            />
            <div className="grid grid-cols-2 gap-3">
              <Choice
                label="Method"
                value={method}
                onChange={setMethod}
                options={[
                  ["GET", "GET"],
                  ["HEAD", "HEAD"],
                  ["POST", "POST"],
                ]}
              />
              <Choice
                label="Check"
                value={every}
                onChange={setEvery}
                options={CHECK_EVERY}
              />
              <Field
                label="Expected status"
                name="expectedStatus"
                type="number"
                placeholder="Any 2xx"
                defaultValue={monitor?.expectedStatus ?? ""}
                error={fields.expectedStatus}
              />
              <Field
                label="Timeout (seconds)"
                name="timeout"
                type="number"
                min={1}
                max={30}
                defaultValue={(monitor?.timeoutMs ?? 10_000) / 1000}
                error={fields.timeoutMs}
              />
            </div>
            <Field
              label="Text the answer must contain (optional)"
              name="keyword"
              defaultValue={monitor?.keyword ?? ""}
              error={fields.keyword}
            />
            <Field
              label="Failures in a row before alerting"
              name="failureThreshold"
              type="number"
              min={1}
              max={10}
              defaultValue={monitor?.failureThreshold ?? 2}
              error={fields.failureThreshold}
            />
            <Label className="justify-between gap-3">
              Warn before the SSL certificate or domain runs out
              <Switch checked={expiry} onCheckedChange={setExpiry} />
            </Label>
            {expiry && <DayPicker value={days} onChange={setDays} />}
            {expiry && fields.expiryDays && (
              <p className="text-sm text-destructive">{fields.expiryDays}</p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              You get a secret address. Have the job call it when it finishes; if the call
              does not arrive in time, you are alerted.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="The job runs every"
                name="period"
                type="number"
                min={1}
                defaultValue={period / unitOf(period)}
                error={fields.intervalSeconds}
              />
              <Choice label="Unit" value={unit} onChange={setUnit} options={UNITS} />
            </div>
            <Field
              label="Allowed to be late by (minutes)"
              name="grace"
              type="number"
              min={0}
              max={1440}
              defaultValue={(monitor?.graceSeconds ?? 300) / 60}
              error={fields.graceSeconds}
            />
          </>
        )}

        <Field
          label="Alert emails (separate with commas)"
          name="alertEmails"
          placeholder={monitor ? "" : "Your address, if left empty"}
          defaultValue={monitor?.alertEmails.join(", ")}
          error={fields.alertEmails ?? fields["alertEmails.0"]}
        />
        {!Object.keys(fields).length && <ErrorMessage error={save.error} />}
        <Button type="submit" className="w-full" disabled={save.isPending}>
          {save.isPending && <Spinner />}
          {monitor ? "Save" : "Add monitor"}
        </Button>
      </form>
    </SidePanel>
  );
}
