# Despliegue

Hay dos opciones: **Vercel** o **Cloudflare Workers**. En las dos, el despliegue de producción se hace **desde tu PC**, porque los datos reales (`data/resumen.json`) solo existen ahí y nunca pasan por GitHub.

## Vercel

> El plan gratis de Vercel (Hobby) es solo para uso personal o no comercial, según sus términos. Para uso de la empresa corresponde el plan Pro, o Cloudflare (abajo).

`vercel.json` apaga el despliegue automático de `main`: si conectas el repo a Vercel, un push a `main` no reemplaza producción con los datos de ejemplo. Las vistas previas de los PR siguen funcionando, con datos de ejemplo.

### Una sola vez

1. `npx vercel@latest login`
2. `npx vercel@latest link` y crea o elige el proyecto `mysproquimia`.
3. **Conecta el almacenamiento de usuarios (gratis).** En vercel.com, abre el proyecto → pestaña **Storage** → **Create Database** → **Upstash for Redis** → plan **Free** → conéctalo al proyecto. Vercel agrega solo las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`; no tienes que copiar nada.
4. **Pon dos variables** en el proyecto → **Settings** → **Environment Variables** (entorno Production):
   - `ADMIN_EMAIL`: tu correo. Ese será el administrador principal.
   - `SETUP_CODE`: una frase que inventes, de 12 caracteres o más (por ejemplo, tres palabras). Sirve una sola vez, para crear tu contraseña.
5. Publica: `npm run vercel:deploy` (abajo).
6. Abre `https://<tu-sitio>/es/configurar`, escribe tu correo, el `SETUP_CODE` y tu contraseña nueva. Entras directo a **Administración**. Esa página se cierra para siempre en cuanto la usas; después puedes borrar `SETUP_CODE` de Vercel.

Desde ahí agregas, quitas y cambias contraseñas de usuarios en `/es/panel/admin`, sin comandos ni volver a publicar.

`SESSION_SECRET` ya no hace falta: si no existe, la app crea una clave al azar y la guarda en Upstash. Si la defines (32 caracteres o más), se usa la tuya. `PANEL_USERS` sigue funcionando para quien ya la tenga; esos usuarios aparecen como "en PANEL_USERS" y al cambiarles la contraseña desde el panel pasan a Upstash.

### Cada vez que publiques

```powershell
python tools/exportar_agregados.py C:\projects\sp\SuchelProquimia_v2.db
npm run vercel:deploy
```

`vercel:deploy` construye en tu PC (`vercel build`, que usa tu `data/resumen.json`) y sube solo el resultado ya construido (`--prebuilt`). El código fuente y `data/resumen.json` no se suben como archivos: el resumen viaja dentro del código del servidor y no queda en los archivos públicos.

Si cambias una variable en Vercel (`ADMIN_EMAIL`, `SETUP_CODE`, `SESSION_SECRET` o `PANEL_USERS`), vuelve a correr `npm run vercel:deploy` para que tome el valor nuevo. Los usuarios que agregas desde el panel no necesitan publicar de nuevo.

## Cloudflare Workers

Con [OpenNext](https://opennext.js.org/cloudflare), en el plan gratis (100,000 peticiones al día).

### Una sola vez

1. Crea una cuenta gratis en Cloudflare.
2. En la carpeta del repo: `npx wrangler login`.
3. Guarda los secretos (no van en ningún archivo):
   ```powershell
   npx wrangler secret put ADMIN_EMAIL
   npx wrangler secret put SETUP_CODE
   npx wrangler secret put UPSTASH_REDIS_REST_URL
   npx wrangler secret put UPSTASH_REDIS_REST_TOKEN
   ```
   Los dos últimos salen de una base gratis creada en upstash.com (pestaña REST API).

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
- Las contraseñas se guardan cifradas con PBKDF2 (nunca en texto) en Upstash, bajo las claves `sp:users`, `sp:setup-done` y `sp:session-secret`. Tu correo y los de los usuarios no van al repositorio, que es público.
- Las sesiones duran 12 horas.

**Si pierdes tu contraseña de administrador:** en upstash.com, en la consola de la base, borra la clave `sp:setup-done` y la entrada de tu correo en `sp:users` (o toda `sp:users`). Pon de nuevo `SETUP_CODE` en Vercel, publica y repite el primer acceso.

**Sin Upstash** (o en Cloudflare sin esas variables) el panel sigue funcionando solo con `PANEL_USERS` y `SESSION_SECRET`, como antes (`npm run usuario -- correo@ejemplo.com` genera cada línea).

**Para probar en tu PC sin Upstash:** pon `SP_STORE=memoria`, `ADMIN_EMAIL` y `SETUP_CODE` en `.env.local` y corre `npm run dev`. Los usuarios viven en memoria y se borran al reiniciar.

## Pendiente de mejorar

- Cambiar la contraseña de alguien no cierra la sesión que ya tenga abierta (dura hasta 12 horas). Eliminarlo sí.
- No hay límite de intentos de login más allá de una pausa de 0.8 s por intento fallido. Con pocos usuarios y contraseñas de 12 caracteres o más es suficiente para empezar; se puede sumar Cloudflare Turnstile o reglas de límite de peticiones.
- El aviso `Node.js middleware support is experimental` de OpenNext se refiere a `src/proxy.ts`, que solo redirige `/` al idioma. Funcionó en la prueba local con el motor de Cloudflare.
