import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Cloudflare Workers con OpenNext. Sin caché incremental: el panel es dinámico
// y las páginas públicas se generan en el build.
export default defineCloudflareConfig();
