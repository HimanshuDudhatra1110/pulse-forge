import { LogOutIcon, Trash2Icon, UserPlusIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";

import { ApiError } from "@/api/client";
import { useAddMember, useMe, useMembers, useRemoveMember } from "@/api/queries";
import type { ProjectRole } from "@/api/types";
import {
  ConfirmAction,
  ErrorMessage,
  Field,
  Loading,
  PageHeader,
  Spinner,
} from "@/components/common";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCurrentProject } from "@/layouts/project-layout";
import { formatDate, initials } from "@/lib/format";

function AddMember({ projectPid }: { projectPid: string }) {
  const add = useAddMember(projectPid);
  const [role, setRole] = useState<ProjectRole>("member");
  const fields = add.error instanceof ApiError ? add.error.fields : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email"));

    add.mutate({ email, role }, { onSuccess: () => form.reset() });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Add someone</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={submit} className="flex flex-wrap items-start gap-3" noValidate>
          <div className="min-w-56 flex-1">
            <Field
              label="Email of an existing account"
              name="email"
              type="email"
              placeholder="teammate@company.com"
              error={fields.email}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <Select value={role} onValueChange={(value) => setRole(value as ProjectRole)}>
              <SelectTrigger id="role" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="member">Member</SelectItem>
                <SelectItem value="owner">Owner</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="mt-5.5" disabled={add.isPending}>
            {add.isPending ? <Spinner /> : <UserPlusIcon />}
            Add
          </Button>
        </form>
        {!fields.email && <ErrorMessage error={add.error} />}
      </CardContent>
    </Card>
  );
}

export function MembersPage() {
  const project = useCurrentProject();
  const { data: user } = useMe();
  const { data: members, isPending, error } = useMembers(project.pid);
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

      {isOwner && <AddMember projectPid={project.pid} />}

      {isPending && <Loading />}
      <ErrorMessage error={error ?? remove.error} />

      {members && (
        <Card className="py-0">
          <ul className="divide-y">
            {members.map((member) => {
              const isMe = member.pid === user?.pid;

              return (
                <li key={member.pid} className="flex flex-wrap items-center gap-3 p-4">
                  <Avatar>
                    <AvatarFallback className="bg-accent text-xs font-medium">
                      {initials(member.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {member.name}
                      {isMe && <span className="text-muted-foreground"> (you)</span>}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {member.email} · joined {formatDate(member.joinedAt)}
                    </p>
                  </div>
                  <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                    {member.role}
                  </Badge>
                  {(isOwner || isMe) && (
                    <ConfirmAction
                      trigger={
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={isMe ? "Leave project" : `Remove ${member.name}`}
                        >
                          {isMe ? <LogOutIcon /> : <Trash2Icon />}
                        </Button>
                      }
                      title={isMe ? "Leave this project?" : `Remove ${member.name}?`}
                      description={
                        isMe
                          ? "You will lose access until an owner adds you again."
                          : "They will lose access to this project."
                      }
                      confirmLabel={isMe ? "Leave" : "Remove"}
                      onConfirm={() =>
                        remove.mutate(member.pid, {
                          onSuccess: () => {
                            if (isMe) navigate("/projects");
                          },
                        })
                      }
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
