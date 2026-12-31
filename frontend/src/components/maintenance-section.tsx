import { PlusIcon, Trash2Icon } from "lucide-react";
import { type FormEvent, useState } from "react";

import { useAddWindow, useRemoveWindow, useWindows } from "@/api/care-queries";
import { ApiError } from "@/api/client";
import { ConfirmAction, ErrorMessage, Field, Spinner } from "@/components/common";
import { DataTable } from "@/components/data-table";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

// A date as <input type="datetime-local"> wants it, in the browser's time.
const local = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

function NewWindow({ base, onClose }: { base: string; onClose: () => void }) {
  const add = useAddWindow(base);
  const fields = add.error instanceof ApiError ? add.error.fields : {};
  const [start] = useState(() => new Date());

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const moment = (name: string) => {
      const date = new Date(String(data.get(name)));
      return Number.isNaN(date.getTime()) ? "" : date.toISOString();
    };
    add.mutate(
      {
        title: String(data.get("title")),
        startsAt: moment("startsAt"),
        endsAt: moment("endsAt"),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && !add.isPending && onClose()}
      title="Plan maintenance"
      description="No alerts are sent between these times. Times are your own."
      locked
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="What is being done" name="title" error={fields.title} autoFocus />
        <Field
          label="Starts"
          name="startsAt"
          type="datetime-local"
          defaultValue={local(start)}
          error={fields.startsAt}
        />
        <Field
          label="Ends"
          name="endsAt"
          type="datetime-local"
          defaultValue={local(new Date(start.getTime() + 3_600_000))}
          error={fields.endsAt}
        />
        {!Object.keys(fields).length && <ErrorMessage error={add.error} />}
        <Button type="submit" className="w-full" disabled={add.isPending}>
          {add.isPending && <Spinner />}
          Plan it
        </Button>
      </form>
    </SidePanel>
  );
}

export function MaintenanceSection({
  base,
  canManage,
}: {
  base: string;
  canManage: boolean;
}) {
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const { data, error } = useWindows(base, page);
  const remove = useRemoveWindow(base);
  const now = Date.now();

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">Planned maintenance</h2>
        {canManage && (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <PlusIcon />
            Plan maintenance
          </Button>
        )}
      </div>
      <ErrorMessage error={error ?? remove.error} />
      {data && (
        <DataTable
          rows={data.rows}
          rowKey={(row) => row.pid}
          empty="Nothing planned"
          paging={{ ...data, onPage: setPage, noun: "window" }}
          columns={[
            {
              header: "Work",
              className: "whitespace-normal",
              cell: (row) => row.title,
            },
            { header: "Starts", cell: (row) => formatDateTime(row.startsAt) },
            { header: "Ends", cell: (row) => formatDateTime(row.endsAt) },
            {
              header: "State",
              cell: (row) =>
                Date.parse(row.endsAt) <= now ? (
                  <Badge variant="outline">Over</Badge>
                ) : Date.parse(row.startsAt) <= now ? (
                  <Badge>Now</Badge>
                ) : (
                  <Badge variant="secondary">Planned</Badge>
                ),
            },
            {
              header: "",
              cell: (row) =>
                canManage && (
                  <ConfirmAction
                    trigger={
                      <Button variant="ghost" size="icon" aria-label="Remove">
                        <Trash2Icon />
                      </Button>
                    }
                    title={`Remove "${row.title}"?`}
                    description="Alerts are sent again for this time."
                    confirmLabel="Remove"
                    onConfirm={() => remove.mutate(row.pid)}
                  />
                ),
            },
          ]}
        />
      )}
      {adding && <NewWindow base={base} onClose={() => setAdding(false)} />}
    </section>
  );
}
