import { KeyRoundIcon } from "lucide-react";
import { useState } from "react";
import { useSshLogins } from "@/api/server-queries";
import { EmptyState, ErrorMessage, Loading } from "@/components/common";
import { DataTable } from "@/components/data-table";
import { Filter, TimeRangeBar, toFirstPage } from "@/components/list-controls";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimeRange } from "@/hooks/use-time-range";
import { useCurrentServer } from "@/layouts/server-layout";
import { formatDateTime } from "@/lib/format";

export function ServerSshLoginsPage() {
  const server = useCurrentServer();
  const time = useTimeRange();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());
  const { data, error, isPending } = useSshLogins(server.pid, time.range, {
    status,
    q,
    page,
  });

  return (
    <>
      <TimeRangeBar time={{ ...time, change: toFirstPage(time.change, setPage) }} />
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          maxLength={100}
          className="w-full sm:w-64"
          placeholder="Search user, IP or method"
          aria-label="Search user, IP or method"
          value={search}
          onChange={(e) => toFirstPage(setSearch, setPage)(e.target.value)}
        />
        <Filter
          label="Result"
          value={status}
          onChange={toFirstPage(setStatus, setPage)}
          options={{ accepted: "Accepted", failed: "Failed" }}
        />
      </div>
      <ErrorMessage error={error} />
      {isPending && <Loading />}

      {data?.total === 0 && (
        <EmptyState
          art="records"
          icon={KeyRoundIcon}
          title="No SSH logins"
          description="No sign-ins match. Try a longer time range or fewer filters."
        />
      )}

      {data && data.total > 0 && (
        <DataTable
          rows={data.rows}
          // Two attempts can be alike, and the list is replaced whole.
          rowKey={(row, i) => `${row.loginAt}${row.username}${row.sourceIp}${i}`}
          empty="No SSH logins in this range"
          paging={{ ...data, noun: "login", onPage: setPage }}
          columns={[
            { header: "Time", cell: (row) => formatDateTime(row.loginAt) },
            { header: "User", className: "font-medium", cell: (row) => row.username },
            {
              header: "From",
              className: "font-mono text-xs",
              cell: (row) =>
                `${row.sourceIp}${row.sourcePort > 0 ? `:${row.sourcePort}` : ""}`,
            },
            { header: "Method", cell: (row) => row.authMethod ?? "–" },
            {
              header: "Result",
              cell: (row) => (
                <Badge variant={row.status === "failed" ? "destructive" : "secondary"}>
                  {row.status}
                </Badge>
              ),
            },
          ]}
        />
      )}
    </>
  );
}
