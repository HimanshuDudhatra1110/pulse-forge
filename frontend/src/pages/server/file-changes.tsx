import { useState } from "react";

import { useFileEvents } from "@/api/server-queries";
import { ErrorMessage, Loading } from "@/components/common";
import { Filter, Pager, TimeRangeBar, toFirstPage } from "@/components/list-controls";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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

export function ServerFileChangesPage() {
  const server = useCurrentServer();
  const time = useTimeRange();
  const [kind, setKind] = useState("");
  const [codeOnly, setCodeOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());
  const { data, error, isPending } = useFileEvents(server.pid, time.range, {
    kind,
    code: codeOnly ? "1" : "0",
    q,
    page,
  });

  return (
    <>
      <TimeRangeBar time={{ ...time, change: toFirstPage(time.change, setPage) }} />
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          maxLength={200}
          className="w-full sm:w-64"
          placeholder="Search paths"
          aria-label="Search paths"
          value={search}
          onChange={(e) => toFirstPage(setSearch, setPage)(e.target.value)}
        />
        <Filter
          label="Change"
          value={kind}
          onChange={toFirstPage(setKind, setPage)}
          options={{
            created: "Created",
            modified: "Modified",
            deleted: "Deleted",
            moved: "Moved",
            attrib: "Permissions",
          }}
        />
        <Label className="flex items-center gap-2 text-sm font-normal">
          <Switch
            checked={codeOnly}
            onCheckedChange={toFirstPage(setCodeOnly, setPage)}
          />
          Code files only
        </Label>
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
                  <TableHead>Change</TableHead>
                  <TableHead>Path</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((row, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: events have no id, and the list is replaced whole.
                  <TableRow key={`${row.eventAt}${row.path}${i}`}>
                    <TableCell className="whitespace-nowrap">
                      {formatDateTime(row.eventAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.codeLike ? "default" : "secondary"}>
                        {row.event}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs break-all whitespace-normal">
                      {row.path}
                    </TableCell>
                  </TableRow>
                ))}
                {data.total === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No file changes in this range
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
          <Pager {...data} noun="change" onPage={setPage} />
        </>
      )}
    </>
  );
}
