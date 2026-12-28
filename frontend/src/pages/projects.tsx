import { FolderKanbanIcon, PlusIcon, UsersIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { useProjects } from "@/api/queries";
import { EmptyState, ErrorMessage, Loading, PageHeader } from "@/components/common";
import { NewProjectDialog } from "@/components/new-project-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";

export function ProjectsPage() {
  const { data: projects, isPending, error } = useProjects();
  const [creating, setCreating] = useState(false);

  const newButton = (
    <Button onClick={() => setCreating(true)}>
      <PlusIcon />
      New project
    </Button>
  );

  return (
    <>
      <PageHeader title="Projects" description="Everything you own or were invited to.">
        {projects && projects.length > 0 && newButton}
      </PageHeader>

      {isPending && <Loading />}
      <ErrorMessage error={error} />

      {projects?.length === 0 && (
        <EmptyState
          icon={FolderKanbanIcon}
          title="Create your first project"
          description="A project holds the APIs and servers you want to watch, and the people who help."
        >
          {newButton}
        </EmptyState>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects?.map((project) => (
          <Link key={project.pid} to={`/projects/${project.pid}`} className="rounded-xl">
            <Card className="h-full transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="truncate">{project.name}</CardTitle>
                <Badge variant={project.role === "owner" ? "default" : "secondary"}>
                  {project.role}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p className="flex items-center gap-2">
                  <UsersIcon className="size-4" />
                  {project.memberCount} {project.memberCount === 1 ? "member" : "members"}
                </p>
                <p>
                  <code className="text-xs">{project.pid}</code> · created{" "}
                  {formatDate(project.createdAt)}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <NewProjectDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
