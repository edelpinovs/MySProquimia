# Cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [versionado semántico](https://semver.org/lang/es/).

## [Sin publicar]

### Eliminado

- `npm run vercel:deploy`: ya no se publica desde la PC.

### Añadido

- Despliegue automático: Vercel publica producción en cada fusión a `main`. El resumen real del panel se sube a Supabase con `npm run datos:subir` y el panel lee el más reciente, sin volver a publicar.

- Supabase como base de datos: usuarios del panel en la tabla `panel_users` y esquema inicial en `supabase/migrations/` con tablas listas para catálogo y analítica. Upstash queda como alternativa.
- Usuarios desde el panel: alta, baja y cambio de contraseña en `/panel/admin`, guardados en Upstash Redis; primer acceso del administrador en `/configurar` con `ADMIN_EMAIL` y `SETUP_CODE`, sin comandos. `SESSION_SECRET` pasa a ser opcional.
- Rol de administrador: `ADMIN_EMAIL` en el servidor da acceso a `/panel/admin`, con la lista de usuarios y su rol, la duración de la sesión y el origen de los datos.
- Fase 2: catálogo público con 35 productos en 8 sectores, búsqueda y filtro por sector, ficha de cada producto, soluciones por sector (qué producto usar para cada tarea) y página de dónde comprar con tienda en línea y mapa de puntos de venta. Datos en `content/catalogo/`, sin precios.
- Fase 1: panel privado de analítica de ventas (año, mes, familia, producto, mercado, zona, provincia) con login para varios usuarios, datos de ejemplo y `tools/exportar_agregados.py` para generar el resumen real en la PC.
- Configuración para desplegar en Cloudflare Workers con OpenNext.
- Proyecto creado desde la plantilla profesional: Next.js + TypeScript con rutas por idioma, ESLint, Prettier, Vitest con cobertura, Conventional Commits, CI en GitHub Actions y Dependabot.
