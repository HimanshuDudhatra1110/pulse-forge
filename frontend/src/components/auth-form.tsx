import type { FormEvent } from "react";
import { Link, useLocation } from "react-router";

import { ApiError } from "@/api/client";
import { useSignIn } from "@/api/queries";
import { ErrorMessage, Field, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";

const COPY = {
  login: {
    title: "Welcome back",
    description: "Sign in to your PulseForge account.",
    submit: "Sign in",
    question: "New here?",
    link: { to: "/register", label: "Create an account" },
  },
  register: {
    title: "Create your account",
    description: "Start by setting up your first project.",
    submit: "Create account",
    question: "Already have an account?",
    link: { to: "/login", label: "Sign in" },
  },
} as const;

export function AuthForm({ mode }: { mode: keyof typeof COPY }) {
  const copy = COPY[mode];
  const location = useLocation();
  const signIn = useSignIn(mode);
  const fields = signIn.error instanceof ApiError ? signIn.error.fields : {};
  const hasFieldErrors = Object.keys(fields).length > 0;

  // The auth layout redirects once the user is set.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    signIn.mutate({
      ...(mode === "register" && { name: String(data.get("name")) }),
      email: String(data.get("email")),
      password: String(data.get("password")),
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
        <p className="text-sm text-muted-foreground">{copy.description}</p>
      </div>

      <form key={mode} onSubmit={submit} className="space-y-4" noValidate>
        {mode === "register" && (
          <Field label="Name" name="name" autoComplete="name" error={fields.name} />
        )}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          error={fields.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          error={fields.password}
        />
        {!hasFieldErrors && <ErrorMessage error={signIn.error} />}
        <Button type="submit" size="lg" className="w-full" disabled={signIn.isPending}>
          {signIn.isPending && <Spinner />}
          {copy.submit}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {copy.question}{" "}
        <Link
          to={copy.link.to}
          state={location.state}
          onClick={() => signIn.reset()}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {copy.link.label}
        </Link>
      </p>
    </div>
  );
}
