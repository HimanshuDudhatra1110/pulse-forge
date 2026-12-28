import type { FormEvent } from "react";
import { useNavigate } from "react-router";

import { ApiError } from "@/api/client";
import { useCreateProject } from "@/api/queries";
import { ErrorMessage, Field, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function NewProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const create = useCreateProject();
  const fields = create.error instanceof ApiError ? create.error.fields : {};

  const close = (next: boolean) => {
    if (!next) create.reset();
    onOpenChange(next);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));

    create.mutate(name, {
      onSuccess: ({ project }) => {
        close(false);
        navigate(`/projects/${project.pid}`);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
            <DialogDescription>
              Monitors, servers and members are organised by project.
            </DialogDescription>
          </DialogHeader>
          <Field
            label="Name"
            name="name"
            placeholder="Production API"
            error={fields.name}
            autoFocus
          />
          {!fields.name && <ErrorMessage error={create.error} />}
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending && <Spinner />}
              Create project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
