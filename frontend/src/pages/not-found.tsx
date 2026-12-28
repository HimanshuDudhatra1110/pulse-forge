import { CompassIcon } from "lucide-react";
import { Link } from "react-router";

import { EmptyState } from "@/components/common";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <EmptyState
      icon={CompassIcon}
      title="Page not found"
      description="The address may be wrong, or the page has moved."
    >
      <Button asChild>
        <Link to="/">Go to overview</Link>
      </Button>
    </EmptyState>
  );
}
