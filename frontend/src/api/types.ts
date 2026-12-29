// What the API returns. Records are identified by `pid`.
export type ProjectRole = "owner" | "member";

export interface User {
  pid: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  isEmailVerified: boolean;
  createdAt: string;
}

export interface Project {
  pid: string;
  name: string;
  role: ProjectRole;
  createdAt: string;
}

export interface ProjectSummary extends Project {
  memberCount: number;
}

export interface Member {
  pid: string;
  name: string;
  email: string;
  role: ProjectRole;
  joinedAt: string;
}

export interface Session {
  pid: string;
  current: boolean;
  signInIp: string;
  lastIp: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  device: { pid: string; browser: string; os: string; type: string };
}

export interface PageMeta {
  total: number;
  page: number;
  perPage: number;
  pages: number;
}
