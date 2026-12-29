# Despliegue

Hay dos opciones: **Vercel** (la que se usa) o **Cloudflare Workers**. Los datos reales del panel nunca pasan por GitHub: se generan en tu PC y se suben a Supabase con `npm run datos:subir` ([DATOS.md](DATOS.md)).

## Vercel

> El plan gratis de Vercel (Hobby) es solo para uso personal o no comercial, según sus términos. Para uso de la empresa corresponde el plan Pro, o Cloudflare (abajo).

El proyecto `mysproquimia` de Vercel está conectado al repo: **cada fusión a `main` publica producción sola**, y cada PR tiene su vista previa. Ya no se publica desde la PC.

### Una sola vez

1. **Revisa el proyecto en Vercel.** Abre el proyecto `mysproquimia` → **Settings** → **Git**: debe decir `edelpinovs/MySProquimia`, y en **Environments** → **Production** la rama `main`. Si tienes otro proyecto (por ejemplo `suchelproquimia`, del repo viejo), no lo uses para este sitio.
2. **Prepara la base de datos en Supabase (plan gratis).** En tu proyecto de supabase.com:
   1. **SQL Editor** → **New query** → pega todo `supabase/migrations/20261228000000_inicial.sql` → **Run**. Crea las tablas de usuarios, ajustes, catálogo y analítica.
   2. **Project Settings** → **API Keys**: copia la **Project URL** y una **secret key** (empieza con `sb_secret_`; también sirve la `service_role` antigua). Esa clave da acceso total: va solo en Vercel y en tu `.env.local`, nunca en el repo ni en una variable `NEXT_PUBLIC_`.
3. **Pon las variables** en el proyecto → **Settings** → **Environment Variables**, entorno **Production**:
   - `SUPABASE_URL`: la Project URL.
   - `SUPABASE_SECRET_KEY`: la secret key (márcala como _Sensitive_).
   - `ADMIN_EMAIL`: tu correo. Ese será el administrador principal.
   - `SETUP_CODE`: una frase que inventes, de 12 caracteres o más. Sirve una sola vez, para crear tu contraseña.

   No las pongas en Preview: así las vistas previas de los PR usan datos de ejemplo y no tocan tu base.

4. **Publica:** fusiona el PR. Si no hay nada que fusionar, en **Deployments** abre el último de `main` → **⋯** → **Redeploy**.
5. Abre `https://<tu-sitio>/es/configurar`, escribe tu correo, el `SETUP_CODE` y tu contraseña nueva. Entras directo a **Administración**. Esa página se cierra en cuanto la usas; después puedes borrar `SETUP_CODE` de Vercel.
6. **Sube los datos reales** desde tu PC: `npm run datos:subir` ([DATOS.md](DATOS.md)).

Desde ahí agregas, quitas y cambias contraseñas de usuarios en `/es/panel/admin`, sin comandos ni volver a publicar.

**Upstash Redis** sigue funcionando como alternativa para los usuarios (`KV_REST_API_URL` y `KV_REST_API_TOKEN`), pero si están las dos, se usa Supabase. Si ya habías hecho el primer acceso con Upstash, al pasar a Supabase lo repites en `/es/configurar` (con `SETUP_CODE` todavía puesto) y después puedes desconectar Upstash en la pestaña **Storage** de Vercel.

`SESSION_SECRET` ya no hace falta: si no existe, la app crea una clave al azar y la guarda en la base. Si la defines (32 caracteres o más), se usa la tuya. `PANEL_USERS` sigue funcionando para quien ya la tenga.

### Día a día

- **Cambios en el código:** se publican solos al fusionar el PR a `main`.
- **Datos nuevos del panel:** `python tools/exportar_agregados.py …` y `npm run datos:subir`. No hace falta publicar.
- **Cambiaste una variable en Vercel:** en **Deployments** → último de `main` → **Redeploy**, para que tome el valor nuevo.

## Cloudflare Workers

Con [OpenNext](https://opennext.js.org/cloudflare), en el plan gratis (100,000 peticiones al día).

### Una sola vez

1. Crea una cuenta gratis en Cloudflare.
2. En la carpeta del repo: `npx wrangler login`.
3. Guarda los secretos (no van en ningún archivo):
   ```powershell
   npx wrangler secret put ADMIN_EMAIL
   npx wrangler secret put SETUP_CODE
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_SECRET_KEY
   ```
   Los dos últimos salen de Supabase, como en el paso 3 de Vercel.

### Cada vez que publiques

```powershell
python tools/exportar_agregados.py C:\projects\sp\SuchelProquimia_v2.db
npm run cf:deploy
```

Queda en `https://suchelproquimia.<tu-subdominio>.workers.dev`. Un dominio propio se conecta después en Cloudflare.

Para probar antes en tu PC con el mismo motor de Cloudflare: crea `.dev.vars` con las dos variables (formato `NOMBRE="valor"`, ignorado por git) y corre `npm run cf:preview`.

## Usuarios

Se manejan en `/es/panel/admin`, solo visible para administradores:

- **Agregar:** correo, contraseña inicial (12 caracteres o más) y rol (usuario o administrador). Comparte la contraseña por un canal privado.
- **Cambiar contraseña:** de cualquier usuario, también la tuya.
- **Eliminar:** su sesión deja de valer en ese momento. No puedes eliminarte a ti mismo ni al administrador principal (`ADMIN_EMAIL`).
- Los usuarios normales ven la analítica; si abren `/es/panel/admin` reciben un 404.
- Las contraseñas se guardan cifradas con PBKDF2 (nunca en texto) en la tabla `panel_users` de Supabase; `app_settings` guarda si ya se usó el primer acceso y la clave de las sesiones. Las tablas tienen RLS activado sin políticas: solo el servidor, con la clave secreta, puede leerlas. Tu correo y los de los usuarios no van al repositorio, que es público.
- Las sesiones duran 12 horas.

**Si pierdes tu contraseña de administrador:** en Supabase → **Table Editor**, borra tu fila de `panel_users` y la fila `setup-done` de `app_settings`. Pon de nuevo `SETUP_CODE` en Vercel, publica y repite el primer acceso.

**Sin base de datos** (ni Supabase ni Upstash) el panel sigue funcionando solo con `PANEL_USERS` y `SESSION_SECRET`, como antes (`npm run usuario -- correo@ejemplo.com` genera cada línea).

**Para probar en tu PC sin base de datos:** pon `SP_STORE=memoria`, `ADMIN_EMAIL` y `SETUP_CODE` en `.env.local` y corre `npm run dev`. Los usuarios viven en memoria y se borran al reiniciar.

## Pendiente de mejorar

- Cambiar la contraseña de alguien no cierra la sesión que ya tenga abierta (dura hasta 12 horas). Eliminarlo sí.
- No hay límite de intentos de login más allá de una pausa de 0.8 s por intento fallido. Con pocos usuarios y contraseñas de 12 caracteres o más es suficiente para empezar; se puede sumar Cloudflare Turnstile o reglas de límite de peticiones.
- El aviso `Node.js middleware support is experimental` de OpenNext se refiere a `src/proxy.ts`, que solo redirige `/` al idioma. Funcionó en la prueba local con el motor de Cloudflare.
