import {
  ActivityIcon,
  type LucideIcon,
  MonitorSmartphoneIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "lucide-react";
import { Link } from "react-router";

import { useMembers, useSessions } from "@/api/queries";
import { EmptyState, PageHeader } from "@/components/common";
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

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={UsersIcon}
          label="Members"
          value={members?.length ?? "–"}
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
          value={sessions?.length ?? "–"}
          to="/account/sessions"
        />
      </div>

      <EmptyState
        icon={ActivityIcon}
        title="Monitors are coming next"
        description="API, server and scheduled job checks for this project will appear here."
      />
    </>
  );
}
