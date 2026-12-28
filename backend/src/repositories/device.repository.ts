import { and, eq } from "drizzle-orm";

import { db } from "../config/database.js";
import { devices } from "../models/device.model.js";
import { duplicateKey } from "../utils/db-errors.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

export interface DeviceDetails {
  browser: string;
  os: string;
  type: string;
  userAgent: string;
  lastIp: string;
}

const findDeviceId = async (userId: number, keyHash: string) => {
  const [device] = await db
    .select({ id: devices.id })
    .from(devices)
    .where(and(eq(devices.userId, userId), eq(devices.keyHash, keyHash)));

  return device?.id;
};

export const updateDevice = async (deviceId: number, details: DeviceDetails) => {
  await db
    .update(devices)
    .set({ ...details, lastSeenAt: new Date() })
    .where(eq(devices.id, deviceId));
};

// Records a sign-in from a device and returns the device's id.
export const saveDevice = async (
  userId: number,
  keyHash: string,
  details: DeviceDetails,
): Promise<number> => {
  const existing = await findDeviceId(userId, keyHash);

  if (existing) {
    await updateDevice(existing, details);
    return existing;
  }

  try {
    await insertWithPid(PID_LENGTH, (pid) =>
      db
        .insert(devices)
        .values({ ...details, pid, userId, keyHash, lastSeenAt: new Date() }),
    );
  } catch (error) {
    // Two sign-ins from a new device at the same moment.
    if (duplicateKey(error) !== "devices_user_key_unique") throw error;
  }

  const id = await findDeviceId(userId, keyHash);
  if (!id) throw new Error("Saved device could not be read back.");

  return id;
};
