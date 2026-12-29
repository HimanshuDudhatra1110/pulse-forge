import { TriangleAlertIcon } from "lucide-react";

import { EmptyState } from "@/components/common";
import { Button } from "@/components/ui/button";

// Shown instead of a page that failed to draw, or whose file is gone because a
// new version was deployed while this tab was open.
export function CrashPage() {
  return (
    <div className="mx-auto max-w-md p-8">
      <EmptyState
        icon={TriangleAlertIcon}
        title="Something went wrong"
        description="This page could not be shown. Reloading usually fixes it, also just after an update."
      >
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </EmptyState>
    </div>
  );
}
