import {
  ActivityIcon,
  type LucideIcon,
  MonitorSmartphoneIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "lucide-react";
import { Link } from "react-router";

import { useMonitors } from "@/api/monitor-queries";
import { useMembers, useSessions } from "@/api/queries";
import { PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCurrentProject } from "@/layouts/project-layout";
import { formatDate } from "@/lib/format";

function Stat({
  icon: Icon,
  label,
  value,
  to,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  to: string;
}) {
  return (
    <Link to={to} className="rounded-xl">
      <Card className="h-full gap-3 transition-colors hover:border-primary/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {label}
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
            <Icon className="size-4" />
          </span>
        </CardHeader>
        <CardContent className="text-2xl font-semibold capitalize">{value}</CardContent>
      </Card>
    </Link>
  );
}

export function OverviewPage() {
  const project = useCurrentProject();
  const { data: members } = useMembers(project.pid);
  const { data: monitors } = useMonitors(project.pid, 1);
  const { data: sessions } = useSessions();
  const base = `/projects/${project.pid}`;

  return (
    <>
      <PageHeader
        title={project.name}
        description={`Created ${formatDate(project.createdAt)}`}
      >
        <Badge variant="outline" className="font-mono">
          {project.pid}
        </Badge>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={ActivityIcon}
          label="Monitors"
          value={monitors?.total ?? "–"}
          to={`${base}/monitors`}
        />
        <Stat
          icon={UsersIcon}
          label="Members"
          value={members?.total ?? "–"}
          to={`${base}/members`}
        />
        <Stat
          icon={ShieldCheckIcon}
          label="Your role"
          value={project.role}
          to={`${base}/settings`}
        />
        <Stat
          icon={MonitorSmartphoneIcon}
          label="Your signed-in devices"
          value={sessions?.total ?? "–"}
          to="/account/sessions"
        />
      </div>
    </>
  );
}
