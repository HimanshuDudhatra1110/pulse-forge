import { CheckIcon } from "lucide-react";
import { Navigate, Outlet, useLocation } from "react-router";

import { useMe } from "@/api/queries";
import { Loading } from "@/components/common";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";

const POINTS = [
  "Keep each product's work in its own project",
  "Invite your team as owners or members",
  "See every signed-in device and log any of them out",
];

export function AuthLayout({ anyone = false }: { anyone?: boolean }) {
  const { data: user, isPending } = useMe();
  const location = useLocation();

  if (isPending) return <Loading />;
  // Go back to the page that asked for sign-in.
  if (user && !anyone) return <Navigate to={location.state?.from ?? "/"} replace />;

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-zinc-950 p-12 text-zinc-50 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -top-40 -left-32 size-[36rem] rounded-full bg-emerald-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-40 -bottom-40 size-[30rem] rounded-full bg-teal-400/15 blur-3xl" />

        <div className="relative flex items-center gap-3 text-lg font-semibold">
          <LogoMark />
          PulseForge
        </div>

        <div className="relative max-w-md space-y-8">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Know when your API is down, and when your scheduled job did not run.
          </h2>
          <ul className="space-y-3 text-zinc-300">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <CheckIcon className="size-4 text-emerald-400" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-zinc-500">Monitoring for developers</p>
      </aside>

      <main className="relative flex items-center justify-center p-6">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-sm space-y-6">
          <div className="flex items-center gap-3 text-lg font-semibold lg:hidden">
            <LogoMark />
            PulseForge
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
