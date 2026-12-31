import { SendIcon, Trash2Icon, UserPlusIcon, UsersRoundIcon } from "lucide-react";
import { type FormEvent, useState } from "react";

import { ApiError } from "@/api/client";
import {
  type Person,
  useAddPerson,
  useInvitePerson,
  usePeople,
  useRemovePerson,
} from "@/api/people-queries";
import {
  ConfirmAction,
  EmptyState,
  ErrorMessage,
  Field,
  Loading,
  PageHeader,
  Spinner,
} from "@/components/common";
import { DataTable } from "@/components/data-table";
import { InvitePanel } from "@/components/invite-panel";
import { SidePanel } from "@/components/side-panel";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, initials } from "@/lib/format";

const STATUS = {
  joined: { label: "Joined", variant: "default" },
  invited: { label: "Invited", variant: "secondary" },
  expired: { label: "Invitation expired", variant: "outline" },
} as const;

function AddPerson({
  open,
  onOpenChange,
  add,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  add: ReturnType<typeof useAddPerson>;
}) {
  const fields = add.error instanceof ApiError ? add.error.fields : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    add.mutate({ email }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title="Add a person"
      description="If they have no account yet, they are emailed an invitation."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field
          label="Email address"
          name="email"
          type="email"
          placeholder="teammate@company.com"
          error={fields.email}
          autoFocus
        />
        {!fields.email && <ErrorMessage error={add.error} />}
        <Button type="submit" className="w-full" disabled={add.isPending}>
          {add.isPending && <Spinner />}
          Add person
        </Button>
      </form>
    </SidePanel>
  );
}

export function PeoplePage() {
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const { data, isPending, error } = usePeople(page);
  const add = useAddPerson();
  const invite = useInvitePerson();
  const remove = useRemovePerson();
  const sent = invite.data?.invitation ?? add.data?.invitation;

  const addButton = (
    <Button
      onClick={() => {
        add.reset();
        invite.reset();
        setAdding(true);
      }}
    >
      <UserPlusIcon />
      Add person
    </Button>
  );

  return (
    <>
      <PageHeader
        title="People"
        description="Your own list to pick from when adding to a project or server. Being on it gives no access."
      >
        {data && data.total > 0 && addButton}
      </PageHeader>

      {isPending && <Loading />}
      <ErrorMessage error={error ?? invite.error ?? remove.error} />

      {data?.total === 0 && (
        <EmptyState
          art="people"
          icon={UsersRoundIcon}
          title="Add the people you work with"
          description="Add them once, then pick them when you add members to a project or a server."
        >
          {addButton}
        </EmptyState>
      )}

      {data && data.total > 0 && (
        <DataTable
          rows={data.people}
          rowKey={(person: Person) => person.pid}
          empty="No people"
          paging={{ ...data, noun: "person", plural: "people", onPage: setPage }}
          columns={[
            {
              header: "Person",
              cell: (person) => (
                <span className="flex items-center gap-2">
                  <Avatar className="size-7">
                    <AvatarFallback className="bg-accent text-xs font-medium">
                      {initials(person.name ?? person.email)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium">{person.name ?? "No account yet"}</span>
                </span>
              ),
            },
            { header: "Email", cell: (person) => person.email },
            { header: "Added", cell: (person) => formatDate(person.addedAt) },
            {
              header: "Status",
              cell: (person) => (
                <Badge variant={STATUS[person.status].variant}>
                  {STATUS[person.status].label}
                </Badge>
              ),
            },
            {
              header: "Actions",
              hideHeader: true,
              align: "right",
              cell: (person) => (
                <span className="flex justify-end gap-1">
                  {person.status !== "joined" && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Send the invitation to ${person.email} again`}
                      title="Send the invitation again"
                      disabled={invite.isPending}
                      onClick={() => {
                        add.reset();
                        invite.mutate(person.pid);
                      }}
                    >
                      <SendIcon />
                    </Button>
                  )}
                  <ConfirmAction
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${person.email}`}
                      >
                        <Trash2Icon />
                      </Button>
                    }
                    title={`Remove ${person.name ?? person.email}?`}
                    description="They keep access to projects and servers they are already in. Invitations you sent them that are not accepted yet are cancelled."
                    confirmLabel="Remove"
                    onConfirm={() => remove.mutate(person.pid)}
                  />
                </span>
              ),
            },
          ]}
        />
      )}

      <AddPerson open={adding} onOpenChange={setAdding} add={add} />
      <InvitePanel
        invitation={sent ?? undefined}
        onClose={() => {
          add.reset();
          invite.reset();
        }}
      />
    </>
  );
}
