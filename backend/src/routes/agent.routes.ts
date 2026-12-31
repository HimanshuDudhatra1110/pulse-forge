import { readFile } from "node:fs/promises";

import { Router } from "express";

// Public, so that a server can fetch them with curl. Neither holds a secret:
// each server's keys live in its own settings file.
const serve = (name: string, type: string, filename: string) => {
  const file = new URL(`../../../agent/${name}`, import.meta.url);

  return async (_req: unknown, res: import("express").Response) => {
    // Bash rejects Windows line endings, whatever this checkout has.
    const text = (await readFile(file, "utf8")).replaceAll("\r\n", "\n");
    res.attachment(filename).type(type).send(text);
  };
};

const router = Router();

router.get(
  "/script",
  serve("server_health_monitor.sh", "text/x-shellscript", "server-monitor.sh"),
);
router.get("/guide", serve("SETUP.md", "text/markdown", "pulseforge-agent-setup.md"));

export default router;
