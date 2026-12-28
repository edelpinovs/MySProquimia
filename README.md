# Suchel Proquimia

Plataforma web de Suchel Proquimia. **Fase 1:** sitio base y panel privado de analítica de ventas, con login para pocos usuarios. **Fase 2:** catálogo público de productos, soluciones por sector y dónde comprar. Siguen el asistente de soluciones de limpieza y el módulo de marketing.

| Parte                                | Quién la ve                                               | Estado                          |
| ------------------------------------ | --------------------------------------------------------- | ------------------------------- |
| Inicio                               | Público                                                   | Fase 1                          |
| Panel de analítica (`/es/panel`)     | Solo usuarios del panel (se manejan en `/es/panel/admin`) | Fase 1                          |
| Catálogo, soluciones y dónde comprar | Público                                                   | Fase 2 (ver `docs/CATALOGO.md`) |
| Asistente de limpieza                | Público                                                   | Fase 3                          |
| Marketing (propuestas)               | Privado                                                   | Fase 4                          |

## Usar el panel en tu PC

```powershell
npm install
python tools/exportar_agregados.py C:\projects\sp\SuchelProquimia_v2.db   # crea data/resumen.json
npm run usuario -- tu-correo@ejemplo.com                                     # crea tu usuario
```

Crea `.env.local` con las dos variables (ver `.env.example`) y corre `npm run dev`. Abre http://localhost:3000/es/login.

Sin `data/resumen.json` el panel muestra **datos de ejemplo inventados**, con un aviso. Cómo se generan y qué contienen los datos: [docs/DATOS.md](docs/DATOS.md). Publicarlo en Vercel o Cloudflare: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

## Configurar el repo

1. Ajusta los módulos en `tools/github/labels.json` (etiquetas `módulo:...`).
2. Configura el repo en GitHub (etiquetas, fusión solo con _squash_, borrar ramas al fusionar):
   ```bash
   python tools/github/configure_repo.py          # muestra qué cambiaría
   python tools/github/configure_repo.py --apply
   ```
3. Crea el tablero kanban (una vez: `gh auth refresh -s project`):
   ```bash
   python tools/github/board.py --apply
   ```

> Proteger la rama `main` (exigir PR y CI en verde) solo está disponible en repos públicos o con GitHub Pro. Si aplica, actívalo en **Settings → Rules → Rulesets** y marca como obligatorios los checks de la CI.

## Qué trae

| Área         | Herramienta                                                                                    | Comando                             |
| ------------ | ---------------------------------------------------------------------------------------------- | ----------------------------------- |
| App          | Next.js 16 (App Router) + React 19 + TypeScript estricto                                       | `npm run dev`                       |
| Idiomas      | Rutas `/es/...` y `/en/...`, idioma detectado del navegador, textos en `src/i18n/dictionaries` | —                                   |
| Lint         | ESLint 9 con las reglas de Next.js (Core Web Vitals y TypeScript)                              | `npm run lint`                      |
| Formato      | Prettier + `.editorconfig`                                                                     | `npm run format`                    |
| Tipos        | `tsc --noEmit` con los tipos de rutas de Next                                                  | `npm run typecheck`                 |
| Pruebas      | Vitest, con cobertura mínima del 80 % en `src/lib` y `src/i18n`                                | `npm test`, `npm run test:coverage` |
| Todo junto   | Lo mismo que corre la CI                                                                       | `npm run check`                     |
| Commits      | Husky + commitlint (Conventional Commits) y lint-staged antes de cada commit                   | automático                          |
| CI           | GitHub Actions: calidad en cada PR y en `main`; título y commits del PR validados              | automático                          |
| Dependencias | Dependabot mensual (npm y Actions), menores agrupadas, mayores a mano                          | automático                          |
| Gestión      | Plantillas de issue (historia, tarea, defecto) y de PR, CODEOWNERS, etiquetas y tablero kanban | `tools/github/`                     |
| Agentes      | `AGENTS.md` con las reglas para Claude Code, Codex, Copilot o Cursor                           | —                                   |

Requiere Node 24 (ver `.nvmrc`; funciona desde 22.12), Python 3 y [GitHub CLI](https://cli.github.com/) para los scripts de `tools/github/`.

## Estructura

```
src/app/[lang]/   Páginas, con el idioma como primer segmento de la URL
src/app/api/      Rutas de API (incluye GET /api/health para monitoreo)
src/i18n/         Idiomas de la app, detección del idioma y diccionarios
src/lib/          Lógica reutilizable, con sus pruebas *.test.ts al lado (analytics/, auth/, catalog/)
src/server/       Código que solo corre en el servidor (sesión)
content/catalogo/ Productos, soluciones por sector y dónde comprar (público, sin precios)
data/             ejemplo.json (inventado, versionado); resumen.json (real, ignorado por git)
src/proxy.ts      Redirige / al idioma del navegador
tools/            exportar_agregados.py, usuario.mjs, datos de ejemplo y scripts de GitHub
docs/             Decisiones y ADR
.github/          CI, Dependabot, plantillas de issue y PR, CODEOWNERS
```

## Cómo se trabaja

Issue → rama corta → Conventional Commits → PR con `Closes #n` → CI en verde → fusión con _squash_. El detalle, incluido qué va en cada idioma, está en [CONTRIBUTING.md](CONTRIBUTING.md).
