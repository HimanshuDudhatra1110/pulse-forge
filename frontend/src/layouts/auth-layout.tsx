import {
  CircleCheckIcon,
  ClockIcon,
  GlobeIcon,
  type LucideIcon,
  ServerIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Navigate, Outlet, useLocation } from "react-router";

import { useMe } from "@/api/queries";
import { Loading } from "@/components/common";
import { LogoMark } from "@/components/logo";
import { PulseTrace } from "@/components/pulse-trace";
import { ThemeToggle } from "@/components/theme";

// An illustration of what gets watched, and labelled as one on screen.
const CHECKS: {
  icon: LucideIcon;
  name: string;
  detail: string;
  warning?: boolean;
}[] = [
  { icon: GlobeIcon, name: "api.yourshop.com", detail: "200 OK in 142 ms" },
  { icon: ClockIcon, name: "nightly-backup", detail: "Ran on time at 02:00" },
  {
    icon: ServerIcon,
    name: "web-01 disk",
    detail: "91% full, email sent",
    warning: true,
  },
];

function Monitor() {
  return (
    <div className="max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] shadow-2xl shadow-black/40 backdrop-blur">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs text-zinc-400">
        <span className="flex items-center gap-2">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
          </span>
          Monitor
        </span>
        <span className="rounded-full border border-white/10 px-2 py-0.5">Example</span>
      </div>
      <PulseTrace className="block h-28 w-full" />
      <ul className="divide-y divide-white/5 border-t border-white/10">
        {CHECKS.map(({ icon: Icon, name, detail, warning }, index) => (
          <li
            key={name}
            className="flex animate-in items-center gap-3 px-4 py-2.5 text-sm duration-700 fill-mode-both fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
            style={{ animationDelay: `${300 + index * 200}ms` }}
          >
            <Icon className="size-4 text-zinc-500" />
            <span className="font-mono text-zinc-200">{name}</span>
            <span className="ml-auto text-zinc-400">{detail}</span>
            {warning ? (
              <TriangleAlertIcon className="size-4 text-amber-400" />
            ) : (
              <CircleCheckIcon className="size-4 text-emerald-400" />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AuthLayout({ anyone = false }: { anyone?: boolean }) {
  const { data: user, isPending } = useMe();
  const location = useLocation();

  if (isPending) return <Loading />;
  // Go back to the page that asked for sign-in.
  if (user && !anyone) return <Navigate to={location.state?.from ?? "/"} replace />;

  return (
    // The backdrop is always dark; the form card follows the theme.
    <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-[#06100d] text-zinc-50">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgb(255_255_255/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.05)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)] [background-size:44px_44px]" />
      <div className="pointer-events-none absolute -top-48 -left-40 -z-10 size-[42rem] rounded-full bg-emerald-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 -bottom-56 -z-10 size-[38rem] rounded-full bg-teal-400/15 blur-3xl" />

      <header className="flex items-center justify-between p-4 md:px-10 md:py-6">
        <div className="dark flex items-center gap-3 text-lg font-semibold text-zinc-50">
          <LogoMark />
          PulseForge
        </div>
        <div className="[&_button]:text-zinc-300 [&_button:hover]:bg-white/10 [&_button:hover]:text-white">
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-4 py-4 md:px-10 lg:grid-cols-[1.2fr_1fr]">
        <section className="hidden space-y-7 lg:block">
          <div className="space-y-4">
            <h2 className="text-4xl leading-tight font-semibold tracking-tight xl:text-[2.75rem]">
              Your systems have a pulse.
              <span className="block bg-gradient-to-r from-emerald-300 to-teal-200 bg-clip-text text-transparent">
                Know when it skips.
              </span>
            </h2>
            <p className="max-w-md text-zinc-400">
              PulseForge checks your APIs, scheduled jobs and servers, and emails you when
              something breaks.
            </p>
          </div>
          <Monitor />
          <p className="text-xs text-zinc-500 motion-reduce:hidden">
            Try it: every key you type is a heartbeat.
          </p>
        </section>

        <div className="mx-auto w-full max-w-md">
          <PulseTrace className="mb-3 block h-16 w-full lg:hidden" />
          <div className="animate-in rounded-2xl border border-white/10 bg-card p-6 text-card-foreground shadow-2xl shadow-black/50 duration-500 fade-in slide-in-from-bottom-4 motion-reduce:animate-none sm:p-8">
            <Outlet />
          </div>
        </div>
      </main>

      <footer className="p-4 text-center text-xs text-zinc-500 md:px-10 lg:text-left">
        Monitoring for developers
      </footer>
    </div>
  );
}
