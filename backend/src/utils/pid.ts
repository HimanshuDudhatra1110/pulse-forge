import { randomInt } from "node:crypto";
import { duplicateKey } from "./db-errors.js";

// Lowercase and digits only: MySQL compares text without regard to case.
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export const PID_LENGTH = 8;
export const SESSION_PID_LENGTH = 16;

export const createPid = (length = PID_LENGTH) =>
  Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

// Runs an insert with a fresh pid, trying again if that pid is already taken.
export const insertWithPid = async (
  length: number,
  insert: (pid: string) => Promise<unknown>,
) => {
  for (let attempt = 1; ; attempt++) {
    const pid = createPid(length);

    try {
      await insert(pid);
      return pid;
    } catch (error) {
      if (attempt < 3 && duplicateKey(error)?.endsWith("_pid_unique")) continue;
      throw error;
    }
  }
};
