import { createHash, randomBytes } from "node:crypto";
import Bowser from "bowser";

import type { DeviceDetails } from "../repositories/device.repository.js";
import type { ClientInfo } from "../utils/request.js";

// Keeps the browser's device id, or gives it a new one.
export const resolveDeviceKey = (deviceKey: string | undefined) =>
  deviceKey && /^[a-f0-9]{64}$/.test(deviceKey)
    ? deviceKey
    : randomBytes(32).toString("hex");

// Only the hash is stored, so the database alone cannot impersonate a device.
export const hashDeviceKey = (deviceKey: string) =>
  createHash("sha256").update(deviceKey).digest("hex");

export const describeDevice = ({ userAgent, ipAddress }: ClientInfo): DeviceDetails => {
  const parsed = userAgent ? Bowser.parse(userAgent) : undefined;

  return {
    browser: parsed?.browser.name || "Unknown browser",
    os: parsed?.os.name || "Unknown system",
    type: parsed?.platform.type || "unknown",
    userAgent,
    lastIp: ipAddress,
  };
};
