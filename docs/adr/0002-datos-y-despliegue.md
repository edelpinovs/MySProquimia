# ADR-0002 · Datos privados y despliegue desde la PC

- Estado: aceptada
- Fecha: 2026-12-27
- Issue:

## Contexto

El panel de analítica usa la facturación de Suchel Proquimia. Es información privada de la empresa: no puede estar en GitHub ni en archivos públicos del sitio. El catálogo, en cambio, será público.

## Alternativas

- Subir la base completa a un servicio (Turso, Supabase) y consultarla desde la app.
- Generar en la PC un resumen de totales, sin clientes, y llevarlo solo dentro del código del servidor.

## Decisión

Resumen de totales generado en la PC con `tools/exportar_agregados.py` (`data/resumen.json`, ignorado por git). La app lo copia a `src/generated/` antes de compilar y lo usa solo en páginas del servidor con sesión iniciada. El sitio se publica desde la PC (`npm run vercel:deploy`, o `npm run cf:deploy` en Cloudflare), porque la CI y las vistas previas de GitHub solo tienen los datos de ejemplo. `vercel.json` apaga el despliegue automático de `main` para que un push no reemplace producción con el ejemplo.

## Consecuencias

- Los datos reales nunca pasan por GitHub; la CI falla si alguien los versiona.
- Actualizar los datos es correr el script y volver a publicar desde la PC.
- No hay detalle por cliente en la web. Si hace falta, se decide en otro ADR (por ejemplo, Turso con login).

> **Actualización (2026-12-29, D-013):** producción ya no se publica desde la PC. Vercel despliega cada fusión a `main` y el resumen real se sube a Supabase con `npm run datos:subir`; el servidor lo lee de ahí. Ver `docs/DATOS.md`.
