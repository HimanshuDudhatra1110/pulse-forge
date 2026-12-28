import type { FormEvent } from "react";
import { useNavigate } from "react-router";

import { ApiError } from "@/api/client";
import { useDeleteProject, useRenameProject } from "@/api/queries";
import {
  ConfirmAction,
  ErrorMessage,
  Field,
  PageHeader,
  Spinner,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCurrentProject } from "@/layouts/project-layout";

export function ProjectSettingsPage() {
  const project = useCurrentProject();
  const rename = useRenameProject(project.pid);
  const remove = useDeleteProject(project.pid);
  const navigate = useNavigate();
  const isOwner = project.role === "owner";
  const fields = rename.error instanceof ApiError ? rename.error.fields : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    rename.mutate(String(new FormData(event.currentTarget).get("name")));
  };

  return (
    <>
      <PageHeader
        title="Project settings"
        description={isOwner ? undefined : "Only owners can change these."}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">General</CardTitle>
          <CardDescription>
            Project ID <code className="font-mono">{project.pid}</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form key={project.pid} onSubmit={submit} className="space-y-4" noValidate>
            <Field
              label="Name"
              name="name"
              defaultValue={project.name}
              disabled={!isOwner}
              error={fields.name}
              className="max-w-sm"
            />
            {isOwner && (
              <div className="flex items-center gap-3">
                <Button type="submit" disabled={rename.isPending}>
                  {rename.isPending && <Spinner />}
                  Save
                </Button>
                <span className="text-sm text-muted-foreground" role="status">
                  {rename.isSuccess && "Saved"}
                </span>
              </div>
            )}
          </form>
          {!fields.name && <ErrorMessage error={rename.error} />}
        </CardContent>
      </Card>

      {isOwner && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base">Delete project</CardTitle>
            <CardDescription>
              Removes the project and its member list. This cannot be undone.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ErrorMessage error={remove.error} />
            <ConfirmAction
              trigger={
                <Button variant="destructive" disabled={remove.isPending}>
                  Delete project
                </Button>
              }
              title={`Delete ${project.name}?`}
              description="This permanently removes the project for every member."
              confirmLabel="Delete"
              onConfirm={() =>
                remove.mutate(undefined, { onSuccess: () => navigate("/projects") })
              }
            />
          </CardContent>
        </Card>
      )}
    </>
  );
}
