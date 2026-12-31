import { FileDiffIcon } from "lucide-react";
import { useState } from "react";
import { useFileEvents } from "@/api/server-queries";
import { EmptyState, ErrorMessage, Loading } from "@/components/common";
import { DataTable } from "@/components/data-table";
import { Filter, TimeRangeBar, toFirstPage } from "@/components/list-controls";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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

      {data?.total === 0 && (
        <EmptyState
          art="records"
          icon={FileDiffIcon}
          title="No file changes"
          description="Nothing changed that matches. Try a longer time range or fewer filters."
        />
      )}

      {data && data.total > 0 && (
        <DataTable
          rows={data.rows}
          // Events have no id, and the list is replaced whole.
          rowKey={(row, i) => `${row.eventAt}${row.path}${i}`}
          empty="No file changes in this range"
          paging={{ ...data, noun: "change", onPage: setPage }}
          columns={[
            { header: "Time", cell: (row) => formatDateTime(row.eventAt) },
            {
              header: "Change",
              cell: (row) => (
                <Badge variant={row.codeLike ? "default" : "secondary"}>
                  {row.event}
                </Badge>
              ),
            },
            {
              header: "Path",
              className: "font-mono text-xs break-all whitespace-normal",
              cell: (row) => row.path,
            },
          ]}
        />
      )}
    </>
  );
}
