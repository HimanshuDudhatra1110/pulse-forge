import { BellIcon } from "lucide-react";
import { useState } from "react";

import { useAlerts, useServers } from "@/api/server-queries";
import { AlertList } from "@/components/alert-list";
import { EmptyState, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { Filter } from "@/components/list-controls";

export function AlertsPage() {
  const [serverPid, setServerPid] = useState("");
  const [page, setPage] = useState(1);
  const { data: servers = [] } = useServers();
  const { data, isPending, error } = useAlerts(serverPid || undefined, page);

  return (
    <>
      <PageHeader
        title="Alerts"
        description="Every alert raised for your servers and monitors."
      >
        <Filter
          label="Server"
          value={serverPid}
          onChange={(value) => {
            setServerPid(value);
            setPage(1);
          }}
          options={Object.fromEntries(servers.map((s) => [s.pid, s.name]))}
        />
      </PageHeader>

      {isPending && <Loading />}
      <ErrorMessage error={error} />

      {data?.total === 0 && (
        <EmptyState
          art="alerts"
          icon={BellIcon}
          title="No alerts"
          description="Monitors alert on their own. Server alerts are off until you switch them on, in a server's Alert settings."
        />
      )}

      {data && data.total > 0 && (
        <AlertList alerts={data.rows} paging={{ ...data, onPage: setPage }} />
      )}
    </>
  );
}
