import { PlusIcon, XIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import {
  type AccessKind,
  type AccountDetail,
  useAddUserAccess,
  useAllOf,
  useCreateUser,
  useEditUser,
  useRemoveUserAccess,
  useSetPassword,
  useUser,
  useUsers,
} from "@/api/admin-queries";
import { ApiError } from "@/api/client";
import { useMe } from "@/api/queries";
import {
  ConfirmAction,
  ErrorMessage,
  Field,
  Loading,
  PageHeader,
  Spinner,
} from "@/components/common";
import { CopyButton } from "@/components/copy-button";
import { DataTable } from "@/components/data-table";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useDebounced } from "@/hooks/use-debounced";

const fieldsOf = (error: unknown) => (error instanceof ApiError ? error.fields : {});

// 16 characters, without ones that are easy to misread.
const randomPassword = () => {
  const letters = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const values = crypto.getRandomValues(new Uint32Array(16));
  return Array.from(values, (value) => letters[value % letters.length]).join("");
};

// Shown in clear, because the admin has to pass it on.
function PasswordInput({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
}) {
  return (
    <div className="space-y-2">
      <Field
        label="Password (at least 8 characters)"
        name="password"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange(randomPassword())}
        >
          Generate
        </Button>
        {value && <CopyButton value={value} label="Copy password" />}
      </div>
    </div>
  );
}

function NewUser({ onClose }: { onClose: () => void }) {
  const create = useCreateUser();
  const [password, setPassword] = useState("");
  const [admin, setAdmin] = useState(false);
  const fields = fieldsOf(create.error);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    create.mutate(
      {
        name: String(data.get("name")),
        email: String(data.get("email")),
        password,
        role: admin ? "ADMIN" : "USER",
      },
      { onSuccess: onClose },
    );
  };

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && !create.isPending && onClose()}
      title="New user"
      description="Give them the email and password yourself; nothing is sent."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name" name="name" error={fields.name} autoFocus />
        <Field label="Email" name="email" type="email" error={fields.email} />
        <PasswordInput value={password} onChange={setPassword} error={fields.password} />
        <div className="flex items-center gap-3 text-sm">
          <Switch
            aria-label="Platform admin"
            checked={admin}
            onCheckedChange={setAdmin}
          />
          Platform admin
        </div>
        {!Object.keys(fields).length && <ErrorMessage error={create.error} />}
        <Button type="submit" className="w-full" disabled={create.isPending}>
          {create.isPending && <Spinner />}
          Create user
        </Button>
      </form>
    </SidePanel>
  );
}

function Access({ account, kind }: { account: AccountDetail; kind: AccessKind }) {
  const { data: all = [], error } = useAllOf(kind);
  const add = useAddUserAccess(account.user.pid, kind);
  const remove = useRemoveUserAccess(account.user.pid, kind);
  const [role, setRole] = useState("member");
  const noun = kind === "projects" ? "project" : "server";
  const given = account[kind];
  const available = all.filter((item) => !given.some((own) => own.pid === item.pid));

  return (
    <section className="space-y-2 border-t pt-4">
      <h3 className="text-sm font-medium capitalize">{kind}</h3>
      {given.length === 0 && (
        <p className="text-sm text-muted-foreground">Not in any {noun}.</p>
      )}
      <ul className="space-y-1">
        {given.map((item) => (
          <li key={item.pid} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{item.name}</span>
            <Badge variant="outline">{item.role}</Badge>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove from ${item.name}`}
              disabled={remove.isPending}
              onClick={() => remove.mutate(item.pid)}
            >
              <XIcon />
            </Button>
          </li>
        ))}
      </ul>
      {available.length > 0 && (
        <div className="flex gap-2">
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger className="w-28" aria-label={`Role in the ${noun}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="member">Member</SelectItem>
              <SelectItem value="owner">Owner</SelectItem>
            </SelectContent>
          </Select>
          {/* Choosing one adds it; the box then goes back to the prompt. */}
          <Select value="" onValueChange={(pid) => add.mutate({ pid, role })}>
            <SelectTrigger className="min-w-0 flex-1" aria-label={`Add to a ${noun}`}>
              <SelectValue placeholder={`Add to a ${noun}`} />
            </SelectTrigger>
            <SelectContent>
              {available.map((item) => (
                <SelectItem key={item.pid} value={item.pid}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <ErrorMessage error={error ?? add.error ?? remove.error} />
    </section>
  );
}

function Account({ account }: { account: AccountDetail }) {
  const { data: me } = useMe();
  const { user } = account;
  const edit = useEditUser(user.pid);
  const reset = useSetPassword(user.pid);
  const [name, setName] = useState(user.name);
  const [password, setPassword] = useState("");
  const isMe = me?.pid === user.pid;
  const active = user.status === "active";
  const admin = user.role === "ADMIN";
  const fields = fieldsOf(edit.error);

  const rename = (event: FormEvent) => {
    event.preventDefault();
    edit.mutate({ name });
  };

  const changePassword = (event: FormEvent) => {
    event.preventDefault();
    reset.mutate(password);
  };

  return (
    <>
      <form onSubmit={rename} className="space-y-2" noValidate>
        <Label htmlFor="account-name">Name</Label>
        <div className="flex gap-2">
          <Input
            id="account-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            type="submit"
            variant="outline"
            disabled={edit.isPending || name === user.name}
          >
            Save
          </Button>
        </div>
        {fields.name && <p className="text-sm text-destructive">{fields.name}</p>}
      </form>

      <section className="space-y-3 border-t pt-4">
        <div className="flex items-center gap-3 text-sm">
          <Switch
            aria-label="Platform admin"
            checked={admin}
            disabled={isMe || edit.isPending}
            onCheckedChange={(on) => edit.mutate({ role: on ? "ADMIN" : "USER" })}
          />
          Platform admin
        </div>
        {isMe ? (
          <p className="text-sm text-muted-foreground">
            You cannot disable your own account or remove your admin role.
          </p>
        ) : active ? (
          <ConfirmAction
            trigger={
              <Button variant="destructive" disabled={edit.isPending}>
                Disable account
              </Button>
            }
            title={`Disable ${user.name}?`}
            description="They are signed out at once, cannot sign in, and their address is taken off every server's alert list."
            confirmLabel="Disable"
            onConfirm={() => edit.mutate({ status: "disabled" })}
          />
        ) : (
          <Button
            variant="outline"
            disabled={edit.isPending}
            onClick={() => edit.mutate({ status: "active" })}
          >
            Enable account
          </Button>
        )}
        {!fields.name && <ErrorMessage error={edit.error} />}
      </section>

      <Access account={account} kind="projects" />
      <Access account={account} kind="servers" />

      <form onSubmit={changePassword} className="space-y-3 border-t pt-4" noValidate>
        <h3 className="text-sm font-medium">New password</h3>
        <PasswordInput
          value={password}
          onChange={(value) => {
            setPassword(value);
            reset.reset();
          }}
          error={fieldsOf(reset.error).password}
        />
        <Button type="submit" variant="outline" disabled={reset.isPending || !password}>
          {reset.isPending && <Spinner />}
          Set password
        </Button>
        {reset.isSuccess && (
          <p className="text-sm" role="status">
            Password changed. Their other sessions are signed out.
          </p>
        )}
        {!fieldsOf(reset.error).password && <ErrorMessage error={reset.error} />}
      </form>
    </>
  );
}

function ManageUser({ userPid, onClose }: { userPid: string; onClose: () => void }) {
  const { data, error, isPending } = useUser(userPid);

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && onClose()}
      title={data?.user.name ?? "User"}
      description={data?.user.email}
    >
      {!data && <ErrorMessage error={error} />}
      {isPending && <Loading />}
      {data && <Account account={data} />}
    </SidePanel>
  );
}

export function UsersPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const term = useDebounced(search.trim());
  const { data, error, isPending } = useUsers(term, page);

  return (
    <>
      <PageHeader title="Users" description="Every account on the platform.">
        <Button onClick={() => setAdding(true)}>
          <PlusIcon />
          New user
        </Button>
      </PageHeader>
      <Input
        type="search"
        aria-label="Search users"
        placeholder="Search by name or email"
        className="max-w-sm"
        maxLength={100}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      {!data && <ErrorMessage error={error} />}
      {isPending && <Loading />}

      {data && (
        <DataTable
          rows={data.rows}
          rowKey={(user) => user.pid}
          empty="No user matches"
          paging={{ ...data, noun: "user", onPage: setPage }}
          columns={[
            { header: "Name", className: "font-medium", cell: (user) => user.name },
            { header: "Email", cell: (user) => user.email },
            {
              header: "Role",
              cell: (user) => (user.role === "ADMIN" ? "Admin" : "User"),
            },
            {
              header: "Status",
              cell: (user) => (
                <Badge variant={user.status === "active" ? "secondary" : "destructive"}>
                  {user.status === "active" ? "Active" : "Disabled"}
                </Badge>
              ),
            },
            { header: "Projects", align: "right", cell: (user) => user.projectCount },
            {
              header: "Manage",
              hideHeader: true,
              align: "right",
              cell: (user) => (
                <Button variant="ghost" size="sm" onClick={() => setOpen(user.pid)}>
                  Manage
                </Button>
              ),
            },
          ]}
        />
      )}

      {adding && <NewUser onClose={() => setAdding(false)} />}
      {open && <ManageUser userPid={open} onClose={() => setOpen(null)} />}
    </>
  );
}
