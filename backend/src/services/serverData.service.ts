import AppError from "../errors/AppError.js";
import {
  findReportPayload,
  listReports,
  type Range,
  type ReportFlag,
  reportSeries,
  reportSummary,
} from "../repositories/report.repository.js";
import {
  type FileEventKind,
  listFileEvents,
  listSshLogins,
} from "../repositories/serverEvent.repository.js";
import { readPayload, requireServerMember } from "./server.service.js";

const BUCKETS = [60, 120, 300, 600, 900, 1800, 3600, 7200];
const MAX_POINTS = 1500;

type Page = { page: number; perPage: number };

const window = ({ page, perPage }: Page) => ({
  limit: perPage,
  offset: (page - 1) * perPage,
});

const paged = <T>(result: { rows: T[]; total: number }, { page, perPage }: Page) => ({
  rows: result.rows,
  total: result.total,
  page,
  pages: Math.max(1, Math.ceil(result.total / perPage)),
});

export const getMetrics = async (userPid: string, serverPid: string, range: Range) => {
  const { server } = await requireServerMember(userPid, serverPid);
  const span = (range.to.getTime() - range.from.getTime()) / 1000;
  const bucketSeconds = BUCKETS.find((size) => span / size <= MAX_POINTS) ?? 7200;

  const [points, summary] = await Promise.all([
    reportSeries(server.id, range, bucketSeconds),
    reportSummary(server.id, range),
  ]);

  // Coverage: reports received against one a minute, while the server existed.
  const firstAt = summary?.firstAt
    ? Date.parse(`${summary.firstAt.replace(" ", "T")}Z`)
    : null;
  const known = Math.min(server.createdAt.getTime(), firstAt ?? Number.POSITIVE_INFINITY);
  const start = Math.max(range.from.getTime(), known);
  const end = Math.min(range.to.getTime(), Date.now());
  const expected = Math.max(1, Math.floor((end - start) / 60_000));
  const reports = summary?.reports ?? 0;

  return {
    bucketSeconds,
    points,
    summary: {
      ...summary,
      expected,
      coverage: Math.min(100, Number(((reports * 100) / expected).toFixed(1))),
    },
  };
};

export const getReports = async (
  userPid: string,
  serverPid: string,
  range: Range,
  flag: ReportFlag,
  page: Page,
) => {
  const { server } = await requireServerMember(userPid, serverPid);
  return paged(await listReports(server.id, range, flag, window(page)), page);
};

export const getReportPayload = async (
  userPid: string,
  serverPid: string,
  reportPid: string,
) => {
  const { server } = await requireServerMember(userPid, serverPid);
  const gz = await findReportPayload(server.id, reportPid);
  if (!gz) throw new AppError(404, "NOT_FOUND", "Report not found");
  return readPayload(gz);
};

export const getFileEvents = async (
  userPid: string,
  serverPid: string,
  range: Range,
  filters: { kind?: FileEventKind | undefined; codeOnly: boolean; search: string },
  page: Page,
) => {
  const { server } = await requireServerMember(userPid, serverPid);
  return paged(await listFileEvents(server.id, range, filters, window(page)), page);
};

export const getSshLogins = async (
  userPid: string,
  serverPid: string,
  range: Range,
  filters: { status?: "accepted" | "failed" | undefined; search: string },
  page: Page,
) => {
  const { server } = await requireServerMember(userPid, serverPid);
  return paged(await listSshLogins(server.id, range, filters, window(page)), page);
};
