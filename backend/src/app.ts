import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";

import { env } from "./config/env.js";
import errorMiddleware from "./middlewares/error.middleware.js";
import notFoundMiddleware from "./middlewares/notFound.middleware.js";
import agentRoutes from "./routes/agent.routes.js";
import routes from "./routes/index.js";
import ingestRoutes from "./routes/ingest.routes.js";
import pingRoutes from "./routes/ping.routes.js";

const app = express();

// Believe X-Forwarded-For only from a proxy on this machine (the Vite dev server).
app.set("trust proxy", "loopback");

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
// Before the small body limit below: reports can be up to 1 MB.
app.use("/api/v1/ingest", ingestRoutes);
// Jobs post whatever they like; the body is not read.
app.use("/api/v1/ping", pingRoutes);
app.use("/api/v1/agent", agentRoutes);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use("/api", routes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
