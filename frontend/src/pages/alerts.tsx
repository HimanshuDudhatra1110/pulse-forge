import { BellIcon } from "lucide-react";
import { useState } from "react";

import { useAlerts, useServers } from "@/api/server-queries";
import { AlertList } from "@/components/alert-list";
import { EmptyState, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { Filter, Pager } from "@/components/list-controls";

export function AlertsPage() {
  const [serverPid, setServerPid] = useState("");
  const [page, setPage] = useState(1);
  const { data: servers = [] } = useServers();
  const { data, isPending, error } = useAlerts(serverPid || undefined, page);

  return (
    <>
      <PageHeader title="Alerts" description="Every alert raised for your servers.">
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
          icon={BellIcon}
          title="No alerts"
          description="Alerts are off until you switch them on: open a server and go to Alert settings."
        />
      )}

      {data && data.total > 0 && (
        <>
          <AlertList alerts={data.rows} />
          <Pager {...data} noun="alert" onPage={setPage} />
        </>
      )}
    </>
  );
}
