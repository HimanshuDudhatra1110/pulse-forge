import type { FormEvent } from "react";

import { useIncident, useIncidentAction } from "@/api/care-queries";
import { ErrorMessage, Loading, Spinner } from "@/components/common";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime, formatSpan } from "@/lib/format";

export function IncidentPanel({
  project,
  pid,
  onClose,
}: {
  project: string;
  pid: string;
  onClose: () => void;
}) {
  const { data, error } = useIncident(project, pid);
  const action = useIncidentAction(project, pid);

  const addNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("note")).trim();
    if (body) action.mutate(body, { onSuccess: () => form.reset() });
  };

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && onClose()}
      title={data ? data.incident.monitorName : "Incident"}
      description={data?.incident.cause}
    >
      <ErrorMessage error={error ?? action.error} />
      {!data && !error && <Loading />}
      {data && (
        <>
          <p className="text-sm">
            Started {formatDateTime(data.incident.startedAt)}
            {data.incident.resolvedAt
              ? ` · lasted ${formatSpan(data.incident.startedAt, data.incident.resolvedAt)}`
              : " · still going"}
          </p>
          {data.incident.acknowledgedAt ? (
            <Badge variant="secondary">
              {data.incident.acknowledgedBy ?? "Someone"} acknowledged it,{" "}
              {formatDateTime(data.incident.acknowledgedAt)}
            </Badge>
          ) : (
            !data.incident.resolvedAt && (
              <Button
                variant="outline"
                disabled={action.isPending}
                onClick={() => action.mutate(null)}
              >
                I'm on it
              </Button>
            )
          )}

          <h3 className="font-medium">Notes</h3>
          {data.notes.length === 0 && (
            <p className="text-sm text-muted-foreground">No notes yet.</p>
          )}
          <ul className="space-y-3">
            {data.notes.map((note) => (
              <li key={`${note.createdAt}-${note.body}`} className="text-sm">
                <p className="text-muted-foreground">
                  {note.author ?? "Removed user"} · {formatDateTime(note.createdAt)}
                </p>
                <p className="break-words whitespace-pre-wrap">{note.body}</p>
              </li>
            ))}
          </ul>
          <form onSubmit={addNote} className="space-y-2">
            <Textarea
              name="note"
              aria-label="Note"
              maxLength={2000}
              placeholder="What happened, and what fixed it"
            />
            <Button type="submit" disabled={action.isPending}>
              {action.isPending && <Spinner />}
              Add note
            </Button>
          </form>
        </>
      )}
    </SidePanel>
  );
}
