import {
  ActivityIcon,
  BellIcon,
  CheckIcon,
  ChevronsUpDownIcon,
  FolderKanbanIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  type LucideIcon,
  MailIcon,
  MailsIcon,
  MonitorSmartphoneIcon,
  PlusIcon,
  ServerIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { useLogout, useProjects } from "@/api/queries";
import type { User } from "@/api/types";
import { ChangePasswordPanel } from "@/components/change-password-panel";
import { LogoMark } from "@/components/logo";
import { NewProjectDialog } from "@/components/new-project-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { initials } from "@/lib/format";
import { readLastProject } from "@/lib/last-project";

const NESTED = new Set(["/servers", "/admin/email-templates"]);

function NavItem({
  to,
  icon: Icon,
  label,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
}) {
  const { pathname } = useLocation();

  // A section stays highlighted on the pages inside it.
  const active = pathname === to || (NESTED.has(to) && pathname.startsWith(`${to}/`));

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={label}>
        <Link to={to}>
          <Icon />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function ComingSoon({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton disabled tooltip={`${label} (coming soon)`}>
        <Icon />
        <span>{label}</span>
      </SidebarMenuButton>
      <SidebarMenuBadge className="text-muted-foreground">Soon</SidebarMenuBadge>
    </SidebarMenuItem>
  );
}

export function AppSidebar({ user }: { user: User }) {
  const { projectPid } = useParams();
  const { data: projects = [] } = useProjects();
  const { pathname } = useLocation();
  const { setOpenMobile, isMobile } = useSidebar();
  const navigate = useNavigate();
  const logout = useLogout();
  const [creating, setCreating] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  // Outside a project page, keep showing the one used last.
  const current =
    projects.find((p) => p.pid === (projectPid ?? readLastProject())) ?? projects[0];
  const base = current && `/projects/${current.pid}`;

  // Close the drawer on phones after choosing something.
  useEffect(() => {
    if (pathname) setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip="Switch project">
                  <LogoMark />
                  <span className="grid flex-1 text-left leading-tight">
                    <span className="truncate font-semibold">
                      {current?.name ?? "PulseForge"}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {current ? `${current.role} · ${current.pid}` : "No project yet"}
                    </span>
                  </span>
                  <ChevronsUpDownIcon className="ml-auto" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
                align="start"
                side={isMobile ? "bottom" : "right"}
              >
                <DropdownMenuLabel>Projects</DropdownMenuLabel>
                {projects.map((project) => (
                  <DropdownMenuItem
                    key={project.pid}
                    onSelect={() => navigate(`/projects/${project.pid}`)}
                  >
                    <FolderKanbanIcon />
                    <span className="truncate">{project.name}</span>
                    {project.pid === current?.pid && <CheckIcon className="ml-auto" />}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setCreating(true)}>
                  <PlusIcon />
                  New project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {base && (
          <SidebarGroup>
            <SidebarGroupLabel>Project</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <NavItem to={base} icon={LayoutDashboardIcon} label="Overview" />
                <ComingSoon icon={ActivityIcon} label="Monitors" />
                <NavItem to={`${base}/members`} icon={UsersIcon} label="Members" />
                <NavItem to={`${base}/settings`} icon={SettingsIcon} label="Settings" />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <NavItem to="/projects" icon={FolderKanbanIcon} label="All projects" />
              <NavItem to="/servers" icon={ServerIcon} label="Servers" />
              <NavItem to="/alerts" icon={BellIcon} label="Alerts" />
              <NavItem
                to="/account/sessions"
                icon={MonitorSmartphoneIcon}
                label="Sessions"
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {user.role === "ADMIN" && (
          <SidebarGroup>
            <SidebarGroupLabel>Administration</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <NavItem to="/admin/users" icon={UsersIcon} label="Users" />
                <NavItem
                  to="/admin/email-templates"
                  icon={MailsIcon}
                  label="Email templates"
                />
                <NavItem to="/admin/email" icon={MailIcon} label="Email sending" />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip="Account">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-accent text-xs font-medium">
                      {initials(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="grid flex-1 text-left leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </span>
                  <ChevronsUpDownIcon className="ml-auto" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
                side={isMobile ? "top" : "right"}
                align="end"
              >
                <DropdownMenuItem onSelect={() => navigate("/account/sessions")}>
                  <MonitorSmartphoneIcon />
                  Signed-in devices
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setChangingPassword(true)}>
                  <KeyRoundIcon />
                  Change password
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => logout.mutate()}>
                  <LogOutIcon />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
      <NewProjectDialog open={creating} onOpenChange={setCreating} />
      {changingPassword && (
        <ChangePasswordPanel onClose={() => setChangingPassword(false)} />
      )}
    </Sidebar>
  );
}
