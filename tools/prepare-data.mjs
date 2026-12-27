// Copia los datos del panel a src/generated/analytics.json antes de dev, build, lint, tipos y pruebas.
// - data/resumen.json (datos reales, solo en tu PC, ignorado por git) si existe;
// - si no, data/ejemplo.json (datos inventados, versionado).
// Con SP_DATOS=ejemplo se fuerza el ejemplo aunque exista el real (la CI lo usa).
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

const real = new URL("../data/resumen.json", import.meta.url);
const sample = new URL("../data/ejemplo.json", import.meta.url);
const target = new URL("../src/generated/analytics.json", import.meta.url);

const useReal = process.env.SP_DATOS !== "ejemplo" && existsSync(real);
mkdirSync(new URL("../src/generated/", import.meta.url), { recursive: true });
copyFileSync(useReal ? real : sample, target);
console.log(
  `Panel: usando ${useReal ? "data/resumen.json (datos reales)" : "data/ejemplo.json (datos de ejemplo)"}.`,
);
