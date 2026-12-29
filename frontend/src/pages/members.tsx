import { useNavigate } from "react-router";

import { useAddMember, useMembers, useRemoveMember } from "@/api/queries";
import { PageHeader } from "@/components/common";
import { MembersPanel } from "@/components/members-panel";
import { useCurrentProject } from "@/layouts/project-layout";

export function MembersPage() {
  const project = useCurrentProject();
  const { data: members, isPending, error } = useMembers(project.pid);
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
        isOwner={isOwner}
        members={members}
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
