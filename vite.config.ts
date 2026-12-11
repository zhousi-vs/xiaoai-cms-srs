import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function docIndex(): Plugin {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    const raw = req.url || "";
    const path = raw.split("?")[0];
    if (path.endsWith("/doc") || path.endsWith("/doc/")) {
      const query = raw.includes("?") ? raw.slice(raw.indexOf("?")) : "";
      req.url = `${path.replace(/\/$/, "")}/index.html${query}`;
    }
    next();
  };
  return {
    name: "doc-index",
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

export default defineConfig({
  base: "/xiaoai-cms-srs/",
  plugins: [react(), docIndex()],
  server: { host: "127.0.0.1", port: 5173 },
  preview: { host: "127.0.0.1", port: 4173 },
});
