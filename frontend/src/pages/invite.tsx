import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { request } from "@/api/client";
import { useMe } from "@/api/queries";
import { AuthForm } from "@/components/auth-form";
import { ErrorMessage, Loading } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useLinkToken } from "@/pages/account-links";

interface Shown {
  email: string;
  inviter: string;
  project: string | null;
  server: string | null;
  hasAccount: boolean;
}

function Note({ title, text, to }: { title: string; text: string; to: string }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button asChild size="lg" className="h-11 w-full">
        <Link to={to}>{to === "/" ? "Open PulseForge" : "Go to sign in"}</Link>
      </Button>
    </div>
  );
}

// Where an emailed invitation lands.
export function InvitePage() {
  const token = useLinkToken();
  const { data: user } = useMe();
  // Who was signed in on arrival: signing up here must not count.
  const [arrivedAs] = useState(user);
  const { data, error, isPending } = useQuery({
    queryKey: ["invitation", token],
    queryFn: async () =>
      (await request<{ invitation: Shown }>("POST", "/auth/invitation", { token }))
        .invitation,
    enabled: !arrivedAs,
    // The link is used up by signing up; do not ask again after that.
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });

  if (arrivedAs) {
    return (
      <Note
        title="You are already signed in"
        text={`You are signed in as ${arrivedAs.email}. To accept an invitation for someone else, log out first or open the link in a private window.`}
        to="/"
      />
    );
  }
  if (isPending) return <Loading />;
  if (!data) {
    return (
      <div className="space-y-4">
        <ErrorMessage error={error} />
        <Button asChild size="lg" className="h-11 w-full">
          <Link to="/login">Go to sign in</Link>
        </Button>
      </div>
    );
  }

  const target = data.project
    ? `the project ${data.project}`
    : data.server
      ? `the server ${data.server}`
      : "PulseForge";

  if (data.hasAccount) {
    return (
      <Note
        title="You already have an account"
        text={`Sign in with ${data.email}. If ${target} is not there, ask ${data.inviter} to add you again.`}
        to="/login"
      />
    );
  }

  return (
    <AuthForm
      mode="register"
      invite={{
        token,
        email: data.email,
        description: `${data.inviter} invited you to ${target}.`,
      }}
    />
  );
}
