import { useState } from "react";
import { useNavigate } from "react-router";

import {
  useAddServerMember,
  useRemoveServerMember,
  useServerMembers,
} from "@/api/server-queries";
import { MembersPanel } from "@/components/members-panel";
import { useCurrentServer } from "@/layouts/server-layout";

export function ServerMembersPage() {
  const server = useCurrentServer();
  const [page, setPage] = useState(1);
  const { data, isPending, error } = useServerMembers(server.pid, page);
  const add = useAddServerMember(server.pid);
  const remove = useRemoveServerMember(server.pid);
  const navigate = useNavigate();

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Only the people listed here can see this server. Members can view it; owners can
        change it. Being in a project that runs on this server does not give access.
      </p>
      <MembersPanel
        noun="server"
        base={`/servers/${server.pid}`}
        isOwner={server.role === "owner"}
        data={data}
        onPage={setPage}
        isPending={isPending}
        error={error ?? remove.error}
        add={add}
        onRemove={(userPid, isMe) =>
          remove.mutate(userPid, {
            onSuccess: () => {
              if (isMe) navigate("/servers");
            },
          })
        }
      />
    </>
  );
}
