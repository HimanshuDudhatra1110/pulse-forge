// Calls a user-supplied address without letting it reach our own network.

import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

import { env } from "../config/env.js";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, bits, "ipv4");
}
// IPv4-mapped addresses (::ffff:127.0.0.1) are matched by the rules above.
for (const [net, bits] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(net, bits, "ipv6");
}

export const isBlockedAddress = (address: string) =>
  !env.ALLOW_PRIVATE_TARGETS &&
  blocked.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");

const PRIVATE = "The address is private or local, which is not allowed";
const MAX_REDIRECTS = 5;
const MAX_BODY = 512 * 1024;

// Judged on the address actually connected to, so a public name that points at
// a private address is caught too.
export const safeLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "");
    if (addresses.some((a) => isBlockedAddress(a.address))) {
      return callback(new Error(PRIVATE), "");
    }
    if (options.all) return callback(null, addresses);
    const [first] = addresses;
    callback(null, first?.address ?? "", first?.family);
  });
};

interface Answer {
  status: number;
  location: string | undefined;
  body: string;
}

const call = (url: URL, method: string, signal: AbortSignal, readBody: boolean) =>
  new Promise<Answer>((resolve, reject) => {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    // A literal address is never looked up, so it is checked here.
    if (isIP(host) && isBlockedAddress(host)) return reject(new Error(PRIVATE));

    const request = (url.protocol === "https:" ? https : http).request(
      url,
      {
        method,
        signal,
        lookup: safeLookup,
        agent: false,
        headers: { "user-agent": "PulseForge-Monitor/1.0", accept: "*/*" },
      },
      (response) => {
        const answer = {
          status: response.statusCode ?? 0,
          location: response.headers.location,
          body: "",
        };
        if (!readBody) {
          response.destroy();
          return resolve(answer);
        }

        const chunks: Buffer[] = [];
        let size = 0;
        const done = () => resolve({ ...answer, body: Buffer.concat(chunks).toString() });
        response.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          if (size >= MAX_BODY) {
            done();
            response.destroy();
          }
        });
        response.on("end", done);
        response.on("error", reject);
      },
    );
    request.on("error", reject);
    request.end();
  });

export interface CheckTarget {
  url: string;
  method: "GET" | "HEAD" | "POST";
  expectedStatus: number | null;
  keyword: string | null;
  timeoutMs: number;
}

export interface CheckResult {
  ok: boolean;
  statusCode: number | null;
  latencyMs: number | null;
  error: string | null;
}

const REASONS: Record<string, string> = {
  ENOTFOUND: "The host name could not be found",
  EAI_AGAIN: "The host name could not be looked up",
  ECONNREFUSED: "Connection refused",
  ECONNRESET: "Connection reset",
  CERT_HAS_EXPIRED: "The SSL certificate has expired",
};

const reason = (error: unknown, timeoutMs: number) => {
  const { name, code, message } = error as NodeJS.ErrnoException;
  if (name === "AbortError" || name === "TimeoutError") {
    return `No answer within ${timeoutMs / 1000} seconds`;
  }
  return (REASONS[code ?? ""] ?? message ?? "The request failed").slice(0, 300);
};

export const httpCheck = async (target: CheckTarget): Promise<CheckResult> => {
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  // One limit for the whole chain of redirects.
  const signal = AbortSignal.timeout(target.timeoutMs);
  const { keyword, expectedStatus } = target;

  try {
    let url = new URL(target.url);
    let { method } = target;

    for (let hop = 0; ; hop++) {
      const answer = await call(url, method, signal, Boolean(keyword));
      const { status } = answer;
      const redirect = [301, 302, 303, 307, 308].includes(status) && answer.location;

      // A 3xx that was asked for is the answer, not something to follow.
      if (redirect && status !== expectedStatus) {
        if (hop >= MAX_REDIRECTS) throw new Error("Too many redirects");
        url = new URL(redirect, url);
        if (!/^https?:$/.test(url.protocol)) throw new Error("Redirected away from http");
        if (status === 303 && method === "POST") method = "GET";
        continue;
      }

      const rightStatus = expectedStatus
        ? status === expectedStatus
        : status >= 200 && status < 300;
      const error = !rightStatus
        ? `Answered with status ${status}`
        : keyword && !answer.body.includes(keyword)
          ? "The expected text is not in the response"
          : null;

      return { ok: !error, statusCode: status, latencyMs: elapsed(), error };
    }
  } catch (error) {
    return {
      ok: false,
      statusCode: null,
      latencyMs: null,
      error: reason(signal.aborted ? signal.reason : error, target.timeoutMs),
    };
  }
};
