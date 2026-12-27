# Decisiones

Registro de lo que ya se acordó, para no volver a discutirlo. Una fila por decisión, la más reciente abajo. **Una decisión no se edita:** si cambia, se agrega otra fila que diga `reemplaza a D-0xx` y la anterior pasa a `reemplazada`.

Estados: `vigente`, `reemplazada`, `pendiente` (propuesta sin acordar).

| ID    | Fecha      | Tema             | Decisión                                                                                                  | Por qué                                                                 | Origen                     | Estado  |
| ----- | ---------- | ---------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------- | ------- |
| D-001 | 2026-12-27 | Flujo de trabajo | Issue → rama corta → Conventional Commits → PR con `Closes #n` → CI en verde → _squash_                   | Trazabilidad entre requisito, código y prueba                           | Plantilla profesional      | vigente |
| D-002 | 2026-12-27 | Ramas            | Nadie empuja directo a `main`; todo entra por pull request                                                | Que cada cambio pase por CI y revisión                                  | Plantilla profesional      | vigente |
| D-003 | 2026-12-27 | Datos del panel  | El panel lee solo un resumen de totales (`data/resumen.json`) generado en la PC; nunca se sube a git      | La facturación y los clientes son información privada de la empresa     | Edel (fase 1)              | vigente |
| D-004 | 2026-12-27 | Acceso           | Analítica privada para Edel y pocos usuarios que él crea en `PANEL_USERS`; catálogo y soluciones públicos | Lo pidió Edel; la empresa está de acuerdo con usar sus datos y su marca | Edel                       | vigente |
| D-005 | 2026-12-27 | Alojamiento      | Cloudflare Workers (plan gratis) con OpenNext, desplegado desde la PC                                     | Vercel Hobby solo admite uso personal o no comercial; costo US$0        | Propuesta de la plataforma | vigente |
| D-006 | 2026-12-27 | Gráficas         | SVG y HTML hechos en el servidor, sin librería de gráficas ni JavaScript en el navegador                  | Menos dependencias y el dato nunca llega a archivos públicos            | Fase 1                     | vigente |
