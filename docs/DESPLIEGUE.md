# Despliegue

Hay dos opciones: **Vercel** o **Cloudflare Workers**. En las dos, el despliegue de producción se hace **desde tu PC**, porque los datos reales (`data/resumen.json`) solo existen ahí y nunca pasan por GitHub.

## Vercel

> El plan gratis de Vercel (Hobby) es solo para uso personal o no comercial, según sus términos. Para uso de la empresa corresponde el plan Pro, o Cloudflare (abajo).

`vercel.json` apaga el despliegue automático de `main`: si conectas el repo a Vercel, un push a `main` no reemplaza producción con los datos de ejemplo. Las vistas previas de los PR siguen funcionando, con datos de ejemplo.

### Una sola vez

1. `npx vercel@latest login`
2. `npx vercel@latest link` y crea o elige el proyecto `suchelproquimia`.
3. Guarda las variables de producción (te pide el valor; no queda en ningún archivo del repo):
   ```powershell
   npx vercel@latest env add PANEL_USERS production
   npx vercel@latest env add SESSION_SECRET production
   npx vercel@latest env add ADMIN_EMAIL production
   ```
   `ADMIN_EMAIL` lleva el correo del administrador (o varios, separados con `;`). Ese correo también tiene que estar en `PANEL_USERS`, porque entra con su contraseña como cualquier usuario.

### Cada vez que publiques

```powershell
python tools/exportar_agregados.py C:\projects\sp\SuchelProquimia_v2.db
npm run vercel:deploy
```

`vercel:deploy` construye en tu PC (`vercel build`, que usa tu `data/resumen.json`) y sube solo el resultado ya construido (`--prebuilt`). El código fuente y `data/resumen.json` no se suben como archivos: el resumen viaja dentro del código del servidor y no queda en los archivos públicos.

Si cambias `PANEL_USERS`, `SESSION_SECRET` o `ADMIN_EMAIL`, vuelve a correr `npm run vercel:deploy` para que tome los valores nuevos.

## Cloudflare Workers

Con [OpenNext](https://opennext.js.org/cloudflare), en el plan gratis (100,000 peticiones al día).

### Una sola vez

1. Crea una cuenta gratis en Cloudflare.
2. En la carpeta del repo: `npx wrangler login`.
3. Guarda los secretos (no van en ningún archivo):
   ```powershell
   npx wrangler secret put PANEL_USERS
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put ADMIN_EMAIL
   ```
   `PANEL_USERS` lleva las líneas de `npm run usuario`, separadas con `;`.

### Cada vez que publiques

```powershell
python tools/exportar_agregados.py C:\projects\sp\SuchelProquimia_v2.db
npm run cf:deploy
```

Queda en `https://suchelproquimia.<tu-subdominio>.workers.dev`. Un dominio propio se conecta después en Cloudflare.

Para probar antes en tu PC con el mismo motor de Cloudflare: crea `.dev.vars` con las dos variables (formato `NOMBRE="valor"`, ignorado por git) y corre `npm run cf:preview`.

## Usuarios

- **Agregar:** `npm run usuario -- correo@ejemplo.com`, suma la línea a `PANEL_USERS` (separadas con `;`), vuelve a guardar la variable y vuelve a publicar.
- **Quitar:** borra su línea, guarda la variable y vuelve a publicar. Su sesión deja de valer en ese momento.
- Las sesiones duran 12 horas.

## Administrador

- Quien esté en `ADMIN_EMAIL` ve el enlace **Administración** en el panel (`/es/panel/admin`): la lista de usuarios con su rol, la duración de la sesión y si el panel usa datos reales o de ejemplo. Nunca muestra contraseñas ni sus hashes.
- Los demás usuarios ven la analítica igual que antes; si abren `/es/panel/admin` reciben un 404.
- El correo del administrador no va en el repositorio, que es público: solo en la variable del servidor.
- La lista es de solo lectura. Para agregar o quitar usuarios se sigue cambiando `PANEL_USERS` y publicando de nuevo.

## Pendiente de mejorar

- No hay límite de intentos de login más allá de una pausa de 0.8 s por intento fallido. Con pocos usuarios y contraseñas de 12 caracteres o más es suficiente para empezar; se puede sumar Cloudflare Turnstile o reglas de límite de peticiones.
- El aviso `Node.js middleware support is experimental` de OpenNext se refiere a `src/proxy.ts`, que solo redirige `/` al idioma. Funcionó en la prueba local con el motor de Cloudflare.
