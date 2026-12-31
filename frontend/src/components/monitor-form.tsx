import { ClockIcon, GlobeIcon, type LucideIcon } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";

import { ApiError } from "@/api/client";
import { type Monitor, useSaveMonitor } from "@/api/monitor-queries";
import { ErrorMessage, Field, Spinner } from "@/components/common";
import { SidePanel } from "@/components/side-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const KINDS: {
  value: Monitor["kind"];
  icon: LucideIcon;
  title: string;
  hint: string;
}[] = [
  {
    value: "http",
    icon: GlobeIcon,
    title: "An API or website",
    hint: "PulseForge calls it on a schedule.",
  },
  {
    value: "heartbeat",
    icon: ClockIcon,
    title: "A scheduled job",
    hint: "The job calls PulseForge when it finishes.",
  },
];

function KindPicker({
  value,
  onChange,
}: {
  value: Monitor["kind"];
  onChange: (kind: Monitor["kind"]) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">What to watch</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {KINDS.map(({ value: kind, icon: Icon, title, hint }) => (
          <label
            key={kind}
            className="relative flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors hover:border-primary/50 has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="kind"
              value={kind}
              checked={value === kind}
              onChange={() => onChange(kind)}
              className="sr-only"
            />
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" />
            <span className="space-y-1">
              <span className="block text-sm font-medium">{title}</span>
              <span className="block text-sm text-muted-foreground">{hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 border-t pt-5 first:border-t-0 first:pt-0">
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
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

// Any other interval, typed in place of the list.
function CustomInterval({
  count,
  unit,
  onCount,
  onUnit,
  onPresets,
  error,
}: {
  count: string;
  unit: string;
  onCount: (count: string) => void;
  onUnit: (unit: string) => void;
  onPresets: () => void;
  error?: string | undefined;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="customEvery">Check every</Label>
        <button
          type="button"
          className="text-sm leading-none text-primary hover:underline"
          onClick={onPresets}
        >
          Back to the list
        </button>
      </div>
      <div className="flex gap-2">
        <Input
          id="customEvery"
          type="number"
          min={1}
          value={count}
          onChange={(event) => onCount(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "customEvery-error" : undefined}
          autoFocus
        />
        <Select value={unit} onValueChange={onUnit}>
          <SelectTrigger className="w-32 shrink-0" aria-label="Unit">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="60">minutes</SelectItem>
            <SelectItem value="3600">hours</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {error && (
        <p id="customEvery-error" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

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
  const saved = monitor?.kind === "http" ? monitor.intervalSeconds : 300;
  const listed = CHECK_EVERY.some(([seconds]) => Number(seconds) === saved);
  const savedUnit = saved % 3600 === 0 ? 3600 : 60;
  const [every, setEvery] = useState(listed ? String(saved) : "custom");
  const [count, setCount] = useState(String(saved / savedUnit));
  const [countUnit, setCountUnit] = useState(String(savedUnit));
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
            intervalSeconds:
              every === "custom" ? Number(count) * Number(countUnit) : Number(every),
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
      {
        onSuccess: onClose,
        // The wrong field may be scrolled out of sight.
        onError: () =>
          setTimeout(() =>
            document
              .querySelector<HTMLElement>('#monitor-form [aria-invalid="true"]')
              ?.focus(),
          ),
      },
    );
  };

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      title={monitor ? "Edit monitor" : "New monitor"}
      wide
      locked
      footer={
        <>
          {!Object.keys(fields).length && <ErrorMessage error={save.error} />}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="lg"
              disabled={save.isPending}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="monitor-form"
              size="lg"
              className="min-w-40"
              disabled={save.isPending}
            >
              {save.isPending && <Spinner />}
              {monitor ? "Save" : "Add monitor"}
            </Button>
          </div>
        </>
      }
    >
      <form id="monitor-form" onSubmit={submit} className="space-y-5 sm:p-2" noValidate>
        {!monitor && <KindPicker value={kind} onChange={setKind} />}

        <Section
          title="The basics"
          hint={
            kind === "http"
              ? "A name for your team, and the address to call."
              : "A name your team will recognise."
          }
        >
          <Field
            label="Name"
            name="name"
            placeholder={kind === "http" ? "Payments API" : "Nightly backup"}
            defaultValue={monitor?.name}
            error={fields.name}
            autoFocus
          />
          {kind === "http" && (
            <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-3">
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
              <Field
                label="Address"
                name="url"
                type="url"
                placeholder="https://api.example.com/health"
                defaultValue={monitor?.url ?? ""}
                error={fields.url}
              />
            </div>
          )}
        </Section>

        {kind === "http" ? (
          <Section title="Checks" hint="How often to call, and what counts as working.">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              {every === "custom" ? (
                <CustomInterval
                  count={count}
                  unit={countUnit}
                  onCount={setCount}
                  onUnit={setCountUnit}
                  onPresets={() => setEvery("300")}
                  error={fields.intervalSeconds}
                />
              ) : (
                <Choice
                  label="Check"
                  value={every}
                  onChange={(value) => {
                    // The custom boxes start from what was picked last.
                    if (value === "custom") {
                      const unit = Number(every) % 3600 === 0 ? 3600 : 60;
                      setCount(String(Number(every) / unit));
                      setCountUnit(String(unit));
                    }
                    setEvery(value);
                  }}
                  options={[...CHECK_EVERY, ["custom", "Custom interval…"]]}
                />
              )}
              <Field
                label="Failures in a row before alerting"
                name="failureThreshold"
                type="number"
                min={1}
                max={10}
                defaultValue={monitor?.failureThreshold ?? 2}
                error={fields.failureThreshold}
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
              placeholder='For example "ok"'
              defaultValue={monitor?.keyword ?? ""}
              error={fields.keyword}
            />
          </Section>
        ) : (
          <Section
            title="Schedule"
            hint="You get a secret address. If the job does not call it in time, you are alerted."
          >
            <div className="grid items-start gap-4 sm:grid-cols-3">
              <Field
                label="The job runs every"
                name="period"
                type="number"
                min={1}
                defaultValue={period / unitOf(period)}
                error={fields.intervalSeconds}
              />
              <Choice label="Unit" value={unit} onChange={setUnit} options={UNITS} />
              <Field
                label="Late by (minutes)"
                name="grace"
                type="number"
                min={0}
                max={1440}
                defaultValue={(monitor?.graceSeconds ?? 300) / 60}
                error={fields.graceSeconds}
              />
            </div>
          </Section>
        )}

        <Section title="Alerts" hint="Who hears about it, and about what.">
          <Field
            label="Alert emails (separate with commas)"
            name="alertEmails"
            placeholder={monitor ? "name@company.com" : "Your address, if left empty"}
            defaultValue={monitor?.alertEmails.join(", ")}
            error={fields.alertEmails ?? fields["alertEmails.0"]}
          />
          {kind === "http" && (
            <div className="space-y-4 rounded-xl border p-4">
              <div className="flex items-center justify-between gap-3 text-sm font-medium">
                Warn before the SSL certificate or domain runs out
                <Switch
                  aria-label="Warn before the SSL certificate or domain runs out"
                  checked={expiry}
                  onCheckedChange={setExpiry}
                />
              </div>
              {expiry && <DayPicker value={days} onChange={setDays} />}
              {expiry && fields.expiryDays && (
                <p className="text-sm text-destructive">{fields.expiryDays}</p>
              )}
            </div>
          )}
        </Section>
      </form>
    </SidePanel>
  );
}
