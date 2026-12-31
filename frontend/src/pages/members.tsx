import { useState } from "react";
import { useNavigate } from "react-router";

import { useAddMember, useMembers, useRemoveMember } from "@/api/queries";
import { PageHeader } from "@/components/common";
import { MembersPanel } from "@/components/members-panel";
import { useCurrentProject } from "@/layouts/project-layout";

export function MembersPage() {
  const project = useCurrentProject();
  const [page, setPage] = useState(1);
  const { data, isPending, error } = useMembers(project.pid, page);
  const add = useAddMember(project.pid);
  const remove = useRemoveMember(project.pid);
  const navigate = useNavigate();
  const isOwner = project.role === "owner";

  return (
    <>
      <PageHeader
        title="Members"
        description={
          isOwner
            ? "Owners manage the project. Members can view it."
            : "Only owners can add or remove people."
        }
      />
      <MembersPanel
        noun="project"
        base={`/projects/${project.pid}`}
        isOwner={isOwner}
        data={data}
        onPage={setPage}
        isPending={isPending}
        error={error ?? remove.error}
        add={add}
        onRemove={(userPid, isMe) =>
          remove.mutate(userPid, {
            onSuccess: () => {
              if (isMe) navigate("/projects");
            },
          })
        }
      />
    </>
  );
}
