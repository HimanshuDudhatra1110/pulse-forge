import { LogOutIcon, Trash2Icon, UserPlusIcon } from "lucide-react";
import { type FormEvent, useState } from "react";

import { ApiError } from "@/api/client";
import { useAllPeople } from "@/api/people-queries";
import { type AddedMember, useMe } from "@/api/queries";
import type { Member, PageMeta, ProjectRole } from "@/api/types";
import {
  ConfirmAction,
  ErrorMessage,
  Field,
  Loading,
  Spinner,
} from "@/components/common";
import { DataTable } from "@/components/data-table";
import { InvitePanel } from "@/components/invite-panel";
import { PendingInvitations } from "@/components/pending-invitations";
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
import { formatDate, initials } from "@/lib/format";

type Invite = { email: string; role: ProjectRole };

function AddMember({
  add,
  members,
}: {
  members: Member[];
  add: {
    data: AddedMember | undefined;
    mutate: (input: Invite, options: { onSuccess: () => void }) => void;
    error: unknown;
    isPending: boolean;
    reset: () => void;
  };
}) {
  const [role, setRole] = useState<ProjectRole>("member");
  const [email, setEmail] = useState("");
  const fields = add.error instanceof ApiError ? add.error.fields : {};
  const { data: people = [] } = useAllPeople(true);
  const here = new Set(members.map((member) => member.email.toLowerCase()));
  const others = people.filter((person) => !here.has(person.email.toLowerCase()));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    add.mutate({ email, role }, { onSuccess: () => setEmail("") });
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
              label="Email address"
              name="email"
              type="email"
              placeholder="teammate@company.com"
              list="people-to-add"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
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
        <datalist id="people-to-add">
          {others.map((person) => (
            <option key={person.pid} value={person.email}>
              {person.name ?? "Invited"}
            </option>
          ))}
        </datalist>
        {others.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            From your people:
            {others.slice(0, 8).map((person) => (
              <Button
                key={person.pid}
                type="button"
                variant={email === person.email ? "default" : "outline"}
                size="sm"
                className="rounded-full"
                title={person.email}
                onClick={() => setEmail(person.email)}
              >
                {person.name ?? person.email}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No account yet? They are emailed an invitation to make one.
          </p>
        )}
        {!fields.email && <ErrorMessage error={add.error} />}
        <InvitePanel invitation={add.data?.invitation} onClose={add.reset} />
      </CardContent>
    </Card>
  );
}

// The member list of a project or a server; both work the same way.
export function MembersPanel({
  noun,
  base,
  isOwner,
  data,
  isPending,
  error,
  add,
  onRemove,
  onPage,
}: {
  noun: "project" | "server";
  // "/projects/:pid" or "/servers/:pid".
  base: string;
  isOwner: boolean;
  data: (PageMeta & { members: Member[] }) | undefined;
  onPage: (page: number) => void;
  isPending: boolean;
  error: unknown;
  add: Parameters<typeof AddMember>[0]["add"];
  onRemove: (userPid: string, isMe: boolean) => void;
}) {
  const { data: user } = useMe();

  return (
    <>
      {isOwner && <AddMember add={add} members={data?.members ?? []} />}

      {isPending && <Loading />}
      <ErrorMessage error={error} />

      {data && (
        <DataTable
          rows={data.members}
          rowKey={(member) => member.pid}
          empty="No members"
          paging={{ ...data, noun: "member", onPage }}
          columns={[
            {
              header: "Member",
              cell: (member) => (
                <span className="flex items-center gap-2">
                  <Avatar className="size-7">
                    <AvatarFallback className="bg-accent text-xs font-medium">
                      {initials(member.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium">
                    {member.name}
                    {member.pid === user?.pid && (
                      <span className="text-muted-foreground"> (you)</span>
                    )}
                  </span>
                </span>
              ),
            },
            { header: "Email", cell: (member) => member.email },
            { header: "Joined", cell: (member) => formatDate(member.joinedAt) },
            {
              header: "Role",
              cell: (member) => (
                <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                  {member.role}
                </Badge>
              ),
            },
            {
              header: "Remove",
              hideHeader: true,
              align: "right",
              cell: (member) => {
                const isMe = member.pid === user?.pid;
                if (!isOwner && !isMe) return null;

                return (
                  <ConfirmAction
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={isMe ? `Leave ${noun}` : `Remove ${member.name}`}
                      >
                        {isMe ? <LogOutIcon /> : <Trash2Icon />}
                      </Button>
                    }
                    title={isMe ? `Leave this ${noun}?` : `Remove ${member.name}?`}
                    description={
                      isMe
                        ? "You will lose access until an owner adds you again."
                        : `They will lose access to this ${noun}.`
                    }
                    confirmLabel={isMe ? "Leave" : "Remove"}
                    onConfirm={() => onRemove(member.pid, isMe)}
                  />
                );
              },
            },
          ]}
        />
      )}

      {isOwner && <PendingInvitations base={base} />}
    </>
  );
}
