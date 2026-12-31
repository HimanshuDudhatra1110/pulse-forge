import { BellRingIcon, FileWarningIcon, PlusIcon, ServerIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { useAlerts, useServerPage } from "@/api/server-queries";
import { AlertList } from "@/components/alert-list";
import { EmptyState, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { Pager } from "@/components/list-controls";
import { NewServerDialog } from "@/components/new-server-dialog";
import { HealthBadge, Meter, Sparkline } from "@/components/stats";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { timeAgo } from "@/lib/format";

export function ServersPage() {
  const [page, setPage] = useState(1);
  const { data, isPending, error } = useServerPage(page);
  const servers = data?.servers;
  const { data: alerts } = useAlerts(undefined, 1, 5);
  const [adding, setAdding] = useState(false);

  const addButton = (
    <Button onClick={() => setAdding(true)}>
      <PlusIcon />
      Add server
    </Button>
  );

  return (
    <>
      <PageHeader title="Servers" description="Health of every machine you look after.">
        {data && data.total > 0 && addButton}
      </PageHeader>

      {isPending && <Loading />}
      <ErrorMessage error={error} />

      {data?.total === 0 && (
        <EmptyState
          art="servers"
          icon={ServerIcon}
          title="Add your first server"
          description="A small script on the server reports its health once a minute: CPU, memory, disks, services, file changes and SSH logins."
        >
          {addButton}
        </EmptyState>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {servers?.map((server) => (
          <Link key={server.pid} to={`/servers/${server.pid}`} className="rounded-xl">
            <Card className="h-full gap-4 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md">
              <CardHeader className="gap-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="truncate">{server.name}</CardTitle>
                  <HealthBadge health={server.health} />
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {[server.hostname ?? server.agentHostname, server.ipAddress]
                    .filter(Boolean)
                    .join(" · ") || server.pid}
                  {server.lastSeenAt && ` · seen ${timeAgo(server.lastSeenAt)}`}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <Meter label="CPU" value={server.cpu} />
                <Meter label="Memory" value={server.mem} />
                <Meter label="Fullest disk" value={server.disk} />
                <div>
                  <p className="text-xs text-muted-foreground">CPU, last 24 hours</p>
                  <Sparkline
                    values={server.trend.cpu}
                    label="CPU over the last 24 hours"
                  />
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <BellRingIcon className="size-3.5" />
                    {server.openAlerts} open alerts
                  </span>
                  <span className="flex items-center gap-1.5">
                    <FileWarningIcon className="size-3.5" />
                    {server.fileChanges} file changes today
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {data && data.total > 0 && (
        <Pager {...data} noun="server" onPage={setPage} hideWhenOnePage />
      )}

      {alerts && alerts.rows.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Recent alerts</h2>
            <Button asChild variant="link" className="h-auto p-0">
              <Link to="/alerts">All alerts</Link>
            </Button>
          </div>
          <AlertList alerts={alerts.rows} />
        </section>
      )}

      <NewServerDialog open={adding} onOpenChange={setAdding} />
    </>
  );
}
