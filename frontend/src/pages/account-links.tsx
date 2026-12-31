import { LockIcon, MailIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";

import { ApiError } from "@/api/client";
import { useAccountLink } from "@/api/queries";
import { AuthField } from "@/components/auth-field";
import { ErrorMessage, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";

const fieldsOf = (error: unknown) => (error instanceof ApiError ? error.fields : {});

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function Back() {
  return (
    <p className="text-center text-sm">
      <Link to="/login" className="font-medium text-primary hover:underline">
        Back to sign in
      </Link>
    </p>
  );
}

// The secret sits after "#", which browsers do not send to any server.
export const useLinkToken = () =>
  useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "",
  )[0];

export function ForgotPasswordPage() {
  const send = useAccountLink("forgot-password");
  const fields = fieldsOf(send.error);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send.mutate({ email: String(new FormData(event.currentTarget).get("email")) });
  };

  return (
    <div className="space-y-6">
      <Heading title="Reset your password" text="We will email you a link." />
      {send.data ? (
        <p className="text-sm" role="status">
          {send.data.message}.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <AuthField
            icon={MailIcon}
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            error={fields.email}
          />
          {!fields.email && <ErrorMessage error={send.error} />}
          <Button
            type="submit"
            size="lg"
            className="h-11 w-full"
            disabled={send.isPending}
          >
            {send.isPending && <Spinner />}
            Send the link
          </Button>
        </form>
      )}
      <Back />
    </div>
  );
}

export function ResetPasswordPage() {
  const token = useLinkToken();
  const reset = useAccountLink("reset-password");
  const fields = fieldsOf(reset.error);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    reset.mutate({ token, password });
  };

  return (
    <div className="space-y-6">
      <Heading
        title="Choose a new password"
        text="Every device is signed out afterwards."
      />
      {reset.data ? (
        <p className="text-sm" role="status">
          {reset.data.message}. Sign in with the new one.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <AuthField
            icon={LockIcon}
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            error={fields.password}
          />
          {!fields.password && <ErrorMessage error={reset.error} />}
          <Button
            type="submit"
            size="lg"
            className="h-11 w-full"
            disabled={reset.isPending}
          >
            {reset.isPending && <Spinner />}
            Save password
          </Button>
        </form>
      )}
      <Back />
    </div>
  );
}

export function VerifyEmailPage() {
  const token = useLinkToken();
  const verify = useAccountLink("verify-email");

  // A button, so that mail scanners opening the link do not use it up.
  return (
    <div className="space-y-6">
      <Heading title="Confirm your email" text="One click and you are done." />
      {verify.data ? (
        <p className="text-sm" role="status">
          {verify.data.message}. You can sign in now.
        </p>
      ) : (
        <>
          <ErrorMessage error={verify.error} />
          <Button
            size="lg"
            className="h-11 w-full"
            disabled={verify.isPending}
            onClick={() => verify.mutate({ token })}
          >
            {verify.isPending && <Spinner />}
            Confirm email
          </Button>
        </>
      )}
      <Back />
    </div>
  );
}
