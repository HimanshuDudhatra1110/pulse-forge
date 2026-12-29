import { useState } from "react";

import { useSshLogins } from "@/api/server-queries";
import { ErrorMessage, Loading } from "@/components/common";
import { Filter, Pager, TimeRangeBar, toFirstPage } from "@/components/list-controls";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

      {data && (
        <>
          <Card className="py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((row, i) => (
                  <TableRow
                    // biome-ignore lint/suspicious/noArrayIndexKey: two attempts can be alike, and the list is replaced whole.
                    key={`${row.loginAt}${row.username}${row.sourceIp}${i}`}
                  >
                    <TableCell className="whitespace-nowrap">
                      {formatDateTime(row.loginAt)}
                    </TableCell>
                    <TableCell className="font-medium">{row.username}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {row.sourceIp}
                      {row.sourcePort > 0 && `:${row.sourcePort}`}
                    </TableCell>
                    <TableCell>{row.authMethod ?? "–"}</TableCell>
                    <TableCell>
                      <Badge
                        variant={row.status === "failed" ? "destructive" : "secondary"}
                      >
                        {row.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {data.total === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No SSH logins in this range
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
          <Pager {...data} noun="login" onPage={setPage} />
        </>
      )}
    </>
  );
}
