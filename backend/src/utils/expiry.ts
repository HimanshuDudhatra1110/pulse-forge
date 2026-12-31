// When a monitored site's certificate and domain run out.

import { isIP } from "node:net";
import tls from "node:tls";

import { env } from "../config/env.js";
import { isBlockedAddress, safeLookup } from "./http-check.js";

const TIMEOUT = 10_000;

// Null when it cannot be read; the HTTP check reports a broken certificate.
export const certificateExpiry = (url: URL) =>
  new Promise<Date | null>((resolve) => {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (url.protocol !== "https:" || (isIP(host) && isBlockedAddress(host))) {
      return resolve(null);
    }

    const socket = tls.connect({
      host,
      port: Number(url.port || 443),
      ...(!isIP(host) && { servername: host }),
      lookup: safeLookup,
      // An expired certificate is exactly what is being looked for.
      rejectUnauthorized: false,
    });
    const done = (value: Date | null) => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(TIMEOUT, () => done(null));
    socket.on("error", () => done(null));
    socket.on("secureConnect", () => {
      const validTo = socket.getPeerCertificate().valid_to;
      done(validTo ? new Date(validTo) : null);
    });
  });

interface Rdap {
  events?: { eventAction?: string; eventDate?: string }[];
}

// Asks the public RDAP registry, shortening "api.shop.example.com" until the
// registered domain is found. Some country endings publish no date.
export const domainExpiry = async (url: URL) => {
  const host = url.hostname.replace(/\.$/, "");
  if (!env.DOMAIN_LOOKUP_URL || isIP(host.replace(/^\[|\]$/g, ""))) return null;
  const labels = host.split(".");

  for (let start = 0; start <= Math.min(labels.length - 2, 3); start++) {
    try {
      const response = await fetch(
        env.DOMAIN_LOOKUP_URL + encodeURIComponent(labels.slice(start).join(".")),
        {
          headers: {
            accept: "application/rdap+json",
            "user-agent": "PulseForge-Monitor/1.0",
          },
          signal: AbortSignal.timeout(TIMEOUT),
        },
      );
      if (response.status === 404) continue;
      if (!response.ok) return null;

      const { events } = (await response.json()) as Rdap;
      const date = events?.find((e) => e.eventAction === "expiration")?.eventDate;
      return date ? new Date(date) : null;
    } catch {
      return null;
    }
  }
  return null;
};
