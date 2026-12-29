import { SearchXIcon } from "lucide-react";
import { useEffect } from "react";
import { Link, Outlet, useOutletContext, useParams } from "react-router";

import { ApiError } from "@/api/client";
import { useProject } from "@/api/queries";
import type { Project } from "@/api/types";
import { EmptyState, Loading } from "@/components/common";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/format";
import { saveLastProject } from "@/lib/last-project";

export function ProjectLayout() {
  const { projectPid = "" } = useParams();
  const { data: project, isPending, error } = useProject(projectPid);

  useEffect(() => {
    if (project) saveLastProject(project.pid);
  }, [project]);

  if (isPending) return <Loading />;
  // A failed refresh keeps the page; "not found" means access is gone.
  if (!project || (error instanceof ApiError && error.status === 404)) {
    return (
      <EmptyState
        icon={SearchXIcon}
        title="Project unavailable"
        description={errorMessage(error)}
      >
        <Button asChild>
          <Link to="/projects">All projects</Link>
        </Button>
      </EmptyState>
    );
  }

  return <Outlet context={project} />;
}

export const useCurrentProject = () => useOutletContext<Project>();
