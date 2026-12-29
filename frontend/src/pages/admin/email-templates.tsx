import { PlusIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { type TemplateList, useCreateTemplate, useTemplates } from "@/api/admin-queries";
import { ApiError } from "@/api/client";
import { ErrorMessage, Field, Loading, PageHeader, Spinner } from "@/components/common";
import { DataTable } from "@/components/data-table";
import { SidePanel } from "@/components/side-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function Choice({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { key: string; label: string }[];
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.key} value={option.key}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function NewRuleTemplate({ list, onClose }: { list: TemplateList; onClose: () => void }) {
  const create = useCreateTemplate();
  const navigate = useNavigate();
  const [event, setEvent] = useState("rule_alert");
  const [rule, setRule] = useState("");
  const fields = create.error instanceof ApiError ? create.error.fields : {};

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name"));

    create.mutate(
      { event, rule, name },
      { onSuccess: ({ template }) => navigate(template.pid) },
    );
  };

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && onClose()}
      title="Wording for one rule"
      description="It starts as a copy of the general email and replaces it for that rule only."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Choice
          label="Email"
          value={event}
          onChange={setEvent}
          options={list.events.filter((item) => item.perRule)}
        />
        <Choice label="Alert rule" value={rule} onChange={setRule} options={list.rules} />
        <Field label="Name" name="name" placeholder="CPU alert" error={fields.name} />
        {!fields.name && <ErrorMessage error={create.error} />}
        <Button type="submit" className="w-full" disabled={create.isPending || !rule}>
          {create.isPending && <Spinner />}
          Create
        </Button>
      </form>
    </SidePanel>
  );
}

export function EmailTemplatesPage() {
  const [page, setPage] = useState(1);
  const { data, error, isPending } = useTemplates(page);
  const [adding, setAdding] = useState(false);
  const eventLabel = (key: string) =>
    data?.events.find((e) => e.key === key)?.label ?? key;

  return (
    <>
      <PageHeader
        title="Email templates"
        description="The wording of every email the platform sends."
      >
        {data && (
          <Button onClick={() => setAdding(true)}>
            <PlusIcon />
            Rule wording
          </Button>
        )}
      </PageHeader>
      <ErrorMessage error={error} />
      {isPending && <Loading />}

      {data && (
        <DataTable
          rows={data.templates}
          rowKey={(template) => template.pid}
          empty="No templates"
          paging={{ ...data, noun: "template", onPage: setPage }}
          columns={[
            {
              header: "Name",
              cell: (template) => (
                <Link to={template.pid} className="font-medium hover:underline">
                  {template.name}
                </Link>
              ),
            },
            {
              header: "Used for",
              cell: (template) =>
                `${eventLabel(template.event)}${
                  template.ruleLabel ? ` · only for ${template.ruleLabel}` : ""
                }`,
            },
            {
              header: "Status",
              cell: (template) => (
                <Badge variant={template.status === "active" ? "secondary" : "outline"}>
                  {template.status === "active" ? "Active" : "Off"}
                </Badge>
              ),
            },
            {
              header: "Edit",
              hideHeader: true,
              align: "right",
              cell: (template) => (
                <Button asChild variant="ghost" size="sm">
                  <Link to={template.pid}>Edit</Link>
                </Button>
              ),
            },
          ]}
        />
      )}

      {adding && data && <NewRuleTemplate list={data} onClose={() => setAdding(false)} />}
    </>
  );
}
