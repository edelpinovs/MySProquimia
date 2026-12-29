// Sube el resumen del panel (data/resumen.json) a Supabase, tabla analytics_snapshots.
// El panel publicado lee el más reciente, así que no hace falta volver a publicar.
//
//   npm run datos:subir                  sube data/resumen.json
//   npm run datos:subir -- otra/ruta.json
//
// Lee SUPABASE_URL y SUPABASE_SECRET_KEY de las variables de entorno o de .env.local
// (ignorado por git). La tabla tiene RLS sin políticas: solo la clave secreta lee y escribe.
import { existsSync, readFileSync } from "node:fs";

const envFile = new URL("../.env.local", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const file = process.argv[2] ?? new URL("../data/resumen.json", import.meta.url);

function stop(message) {
  console.error(`No se subió nada: ${message}`);
  process.exit(1);
}

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  stop("faltan SUPABASE_URL y SUPABASE_SECRET_KEY. Ponlas en .env.local (ver docs/DATOS.md).");
}
if (key.startsWith("sb_publishable_")) {
  stop("esa es la clave pública (sb_publishable_). Usa la secreta (sb_secret_).");
}
if (!existsSync(file)) {
  stop(`no existe ${file}. Genéralo con tools/exportar_agregados.py.`);
}

let summary;
try {
  summary = JSON.parse(readFileSync(file, "utf8"));
} catch (error) {
  stop(`el archivo no es JSON válido (${error.message}).`);
}

const lists = ["monthly", "yearly", "families", "products", "markets", "zones", "provinces"];
const missing = lists.filter((name) => !Array.isArray(summary?.[name]));
if (typeof summary?.generatedAt !== "string" || Number.isNaN(Date.parse(summary.generatedAt))) {
  missing.unshift("generatedAt");
}
if (missing.length > 0) {
  stop(
    `al resumen le falta: ${missing.join(", ")}. Vuelve a generarlo con tools/exportar_agregados.py.`,
  );
}
if (summary.sample !== false) {
  stop("son datos de ejemplo (sample distinto de false). Solo se suben los reales.");
}

const auth = key.startsWith("sb_")
  ? { apikey: key }
  : { apikey: key, Authorization: `Bearer ${key}` };
const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/analytics_snapshots`, {
  method: "POST",
  headers: { ...auth, "Content-Type": "application/json", Prefer: "return=minimal" },
  body: JSON.stringify({ generated_at: summary.generatedAt, sample: false, data: summary }),
});
if (!response.ok) {
  const text = await response.text();
  let message = text;
  try {
    message = JSON.parse(text).message ?? text;
  } catch {
    // Deja el texto tal cual.
  }
  stop(`Supabase respondió ${response.status}: ${message}`);
}

const kb = Math.round(Buffer.byteLength(JSON.stringify(summary)) / 1024);
console.log(
  `Resumen subido a Supabase (${kb} KB, generado el ${summary.generatedAt}). El panel lo muestra en la próxima carga.`,
);
