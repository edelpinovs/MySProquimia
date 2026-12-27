# Despliegue en Cloudflare Workers

La app está lista para Cloudflare Workers con [OpenNext](https://opennext.js.org/cloudflare), en el plan gratis (100,000 peticiones al día). **Todavía no está publicada.** Se eligió Cloudflare porque el plan gratis de Vercel solo admite uso personal o no comercial.

El despliegue se hace **desde tu PC**, porque los datos reales (`data/resumen.json`) solo existen ahí y nunca pasan por GitHub.

## Una sola vez

1. Crea una cuenta gratis en Cloudflare.
2. En la carpeta del repo: `npx wrangler login`.
3. Guarda los secretos (no van en ningún archivo):
   ```powershell
   npx wrangler secret put PANEL_USERS
   npx wrangler secret put SESSION_SECRET
   ```
   `PANEL_USERS` lleva las líneas de `npm run usuario`, separadas con `;`.

## Cada vez que publiques

```powershell
python tools/exportar_agregados.py C:\projects\sp\SuchelProquimia_v2.db
npm run cf:deploy
```

Queda en `https://suchelproquimia.<tu-subdominio>.workers.dev`. Un dominio propio se conecta después en Cloudflare.

Para probar antes en tu PC con el mismo motor de Cloudflare: crea `.dev.vars` con las dos variables (formato `NOMBRE="valor"`, ignorado por git) y corre `npm run cf:preview`.

## Usuarios

- **Agregar:** `npm run usuario -- correo@ejemplo.com`, suma la línea a `PANEL_USERS` y vuelve a guardar el secreto.
- **Quitar:** borra su línea y vuelve a guardar el secreto. Su sesión deja de valer al momento.
- Las sesiones duran 12 horas.

## Pendiente de mejorar

- No hay límite de intentos de login más allá de una pausa de 0.8 s por intento fallido. Con pocos usuarios y contraseñas de 12 caracteres o más es suficiente para empezar; se puede sumar Cloudflare Turnstile o reglas de límite de peticiones.
- El aviso `Node.js middleware support is experimental` de OpenNext se refiere a `src/proxy.ts`, que solo redirige `/` al idioma. Funcionó en la prueba local con el motor de Cloudflare.
