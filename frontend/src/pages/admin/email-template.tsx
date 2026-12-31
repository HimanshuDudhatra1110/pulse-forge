import { ArrowLeftIcon, EyeIcon, SendIcon } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  type EmailEvent,
  type Template,
  useDeleteTemplate,
  usePreviewTemplate,
  useResetTemplate,
  useSaveTemplate,
  useTemplate,
  useTemplates,
  useTestTemplate,
} from "@/api/admin-queries";
import { ApiError } from "@/api/client";
import { EmailFrame } from "@/components/alert-list";
import {
  ConfirmAction,
  ErrorMessage,
  Field,
  Loading,
  PageHeader,
  Spinner,
} from "@/components/common";
import { RichEditor, type RichEditorHandle } from "@/components/rich-editor";
import { SidePanel } from "@/components/side-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

function Editor({ template, event }: { template: Template; event: EmailEvent }) {
  const navigate = useNavigate();
  const save = useSaveTemplate(template.pid);
  const reset = useResetTemplate(template.pid);
  const remove = useDeleteTemplate(template.pid);
  const preview = usePreviewTemplate();
  const test = useTestTemplate();

  // The frame around every email is a whole page of tables: HTML only.
  const htmlOnly = template.event === "layout";
  const [name, setName] = useState(template.name);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [active, setActive] = useState(template.status === "active");
  // Bumped to reload the editor after a reset.
  const [version, setVersion] = useState(0);
  const visual = useRef<RichEditorHandle>(null);
  const subjectInput = useRef<HTMLInputElement>(null);
  const lastFocus = useRef<"subject" | "body">("body");

  const fields = save.error instanceof ApiError ? save.error.fields : {};
  const draft = { event: template.event, rule: template.rule, subject, body };
  const changed =
    name !== template.name ||
    subject !== template.subject ||
    body !== template.body ||
    active !== (template.status === "active");

  // Puts {{name}} where the cursor was last.
  const insert = (variable: string) => {
    const text = `{{${variable}}}`;
    if (lastFocus.current === "body") {
      visual.current?.insert(text);
      return;
    }

    const field = subjectInput.current;
    if (!field) return;
    const start = field.selectionStart ?? subject.length;
    const end = field.selectionEnd ?? start;
    setSubject(subject.slice(0, start) + text + subject.slice(end));
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const load = (next: Template) => {
    setSubject(next.subject);
    setBody(next.body);
    setVersion((v) => v + 1);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(
      { name, subject, body, status: active ? "active" : "inactive" },
      // The server cleans the HTML; show what was kept.
      { onSuccess: ({ template: saved }) => load(saved) },
    );
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_16rem] [&>*]:min-w-0">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field
          label="Template name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fields.name}
        />
        {event.hasSubject && (
          <Field
            ref={subjectInput}
            label="Subject"
            name="subject"
            value={subject}
            onFocus={() => (lastFocus.current = "subject")}
            onChange={(e) => setSubject(e.target.value)}
            error={fields.subject}
          />
        )}

        <fieldset className="min-w-0 space-y-2">
          <Label>Email text</Label>
          <RichEditor
            key={version}
            ref={visual}
            wholePage={htmlOnly}
            value={body}
            onChange={setBody}
            onFocus={() => (lastFocus.current = "body")}
          />
          {fields.body && <p className="text-sm text-destructive">{fields.body}</p>}
        </fieldset>

        {!htmlOnly && (
          <div className="flex items-center gap-3 text-sm">
            <Switch
              aria-label="Send this email"
              checked={active}
              onCheckedChange={setActive}
            />
            <span>
              Send this email
              <span className="block text-sm text-muted-foreground">
                {template.rule
                  ? "When off, this rule uses the general wording again."
                  : "When off, this email is not sent at all."}
              </span>
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending && <Spinner />}
            Save
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={preview.isPending}
            onClick={() => preview.mutate(draft)}
          >
            {preview.isPending ? <Spinner /> : <EyeIcon />}
            Preview
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={test.isPending}
            onClick={() => test.mutate(draft)}
          >
            {test.isPending ? <Spinner /> : <SendIcon />}
            Send me a test
          </Button>
          <ConfirmAction
            trigger={
              <Button type="button" variant="ghost">
                Reset to default
              </Button>
            }
            title="Reset to the built-in wording?"
            description="Your subject and text for this email are replaced."
            confirmLabel="Reset"
            onConfirm={() =>
              reset.mutate(undefined, { onSuccess: ({ template: next }) => load(next) })
            }
          />
          {template.rule && (
            <ConfirmAction
              trigger={
                <Button type="button" variant="ghost" className="text-destructive">
                  Delete
                </Button>
              }
              title={`Delete ${template.name}?`}
              description="This rule goes back to the general wording."
              confirmLabel="Delete"
              onConfirm={() =>
                remove.mutate(undefined, {
                  onSuccess: () => navigate("/admin/email-templates"),
                })
              }
            />
          )}
          <span className="text-sm text-muted-foreground" role="status">
            {changed ? "Unsaved changes" : save.isSuccess ? "Saved" : ""}
          </span>
        </div>

        {!Object.keys(fields).length && (
          <ErrorMessage error={save.error ?? reset.error ?? remove.error} />
        )}
        <ErrorMessage error={preview.error ?? test.error} />
        {test.data && (
          <p className="text-sm" role="status">
            {test.data.sent
              ? `Test sent to ${test.data.to}.`
              : `Not sent: ${test.data.error}`}
          </p>
        )}
      </form>

      <Card className="h-fit gap-3">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Variables</CardTitle>
          <p className="text-xs text-muted-foreground">Click one to insert it.</p>
        </CardHeader>
        <CardContent className="max-h-[32rem] space-y-2 overflow-y-auto">
          {Object.entries(event.variables).map(([variable, info]) => (
            <div key={variable}>
              <button
                type="button"
                className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs hover:bg-accent"
                // Keep the cursor where it is in the editor.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(variable)}
              >
                {`{{${variable}}}`}
              </button>
              <p className="text-xs text-muted-foreground">
                {info.description}
                {event.required.includes(variable) && " (required)"}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <SidePanel
        open={Boolean(preview.data)}
        wide
        onOpenChange={(open) => !open && preview.reset()}
        title={preview.data?.subject || "Preview"}
        description="Filled with example values."
      >
        {preview.data && <EmailFrame html={preview.data.html} title="Email preview" />}
      </SidePanel>
    </div>
  );
}

export function EmailTemplatePage() {
  const { templatePid = "" } = useParams();
  const { data: template, error, isPending } = useTemplate(templatePid);
  const { data: list } = useTemplates();
  const event = list?.events.find((e) => e.key === template?.event);

  return (
    <>
      <Button asChild variant="link" className="h-auto p-0 text-muted-foreground">
        <Link to="/admin/email-templates">
          <ArrowLeftIcon />
          All templates
        </Link>
      </Button>
      <ErrorMessage error={error} />
      {isPending && <Loading />}
      {template && event && (
        <>
          <PageHeader title={template.name} description={event.description} />
          <Editor key={template.pid} template={template} event={event} />
        </>
      )}
    </>
  );
}
