import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const { BACKEND_URL = "http://localhost:3000" } = loadEnv(
    mode,
    process.cwd(),
    "BACKEND_",
  );

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    server: {
      port: 5173,
      strictPort: true,
      // The browser sees one origin, so the backend's cookies just work.
      proxy: { "/api": { target: BACKEND_URL, xfwd: true } },
    },
  };
});
