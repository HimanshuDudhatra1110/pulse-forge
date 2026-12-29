import { Navigate, Outlet } from "react-router";

import { useMe } from "@/api/queries";

// Only hides the screens; the backend checks the role on every request.
export function AdminLayout() {
  const { data: user } = useMe();

  if (user?.role !== "ADMIN") return <Navigate to="/" replace />;

  return <Outlet />;
}
