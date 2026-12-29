import { SendIcon } from "lucide-react";

import { useMailSettings, useTestEmail } from "@/api/admin-queries";
import { ErrorMessage, Loading, PageHeader, Spinner } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function EmailSettingsPage() {
  const { data, error, isPending } = useMailSettings();
  const test = useTestEmail();

  return (
    <>
      <PageHeader
        title="Email sending"
        description="Set with the SMTP_ values in the backend's environment."
      />
      <ErrorMessage error={error} />
      {isPending && <Loading />}

      {data && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">SMTP server</CardTitle>
            <Badge variant={data.configured ? "secondary" : "destructive"}>
              {data.configured ? "Configured" : "Not set up"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {!data.configured && (
              <p className="text-sm text-muted-foreground">
                Alerts are recorded but not delivered. In development each email is saved
                to
                <code> backend/storage/mail</code>.
              </p>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
              {[
                ["Host", data.host ?? "–"],
                ["Port", data.port],
                ["Security", data.security],
                ["User", data.username ?? "–"],
                ["From", `${data.fromName} <${data.fromAddress}>`],
              ].map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="break-all">{value}</dd>
                </div>
              ))}
            </dl>
            <Button
              variant="outline"
              disabled={test.isPending}
              onClick={() => test.mutate()}
            >
              {test.isPending ? <Spinner /> : <SendIcon />}
              Send me a test email
            </Button>
            <ErrorMessage error={test.error} />
            {test.data && (
              <p className="text-sm" role="status">
                {test.data.sent
                  ? `Sent to ${test.data.to}.`
                  : `Not sent: ${test.data.error}`}
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
