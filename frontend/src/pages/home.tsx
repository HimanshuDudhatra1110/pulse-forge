import { Navigate } from "react-router";

import { useProjects } from "@/api/queries";
import { ErrorMessage, Loading } from "@/components/common";
import { readLastProject } from "@/lib/last-project";

// Opens the project used last, or the list when there is none yet.
export function HomePage() {
  const { data: projects, isPending, error } = useProjects();

  if (isPending) return <Loading />;
  if (error) return <ErrorMessage error={error} />;

  const project = projects.find((p) => p.pid === readLastProject()) ?? projects[0];

  return <Navigate to={project ? `/projects/${project.pid}` : "/projects"} replace />;
}
