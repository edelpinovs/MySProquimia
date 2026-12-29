# Datos del panel de analítica

El panel no lee la base de facturación. Lee un **resumen de totales** que generas en tu PC.

## Qué contiene el resumen

`tools/exportar_agregados.py` abre `SuchelProquimia_v2.db` en solo lectura y escribe `data/resumen.json` con:

- totales por mes y por año: importe, líneas de factura, clientes con compras (solo la cantidad) y unidades;
- importe por año de cada familia, producto (los 60 primeros y el resto en "Otros"), mercado, zona y provincia.

**No contiene** nombres ni códigos de clientes, números de factura ni líneas sueltas. Los mercados, zonas y provincias con menos de 3 clientes se juntan en "Otros", para que no se pueda deducir lo que compró un cliente concreto.

Antes de escribir, el script cuadra la suma agrupada contra la suma directa de `lineas_factura`. Si no cuadra, se detiene y no escribe nada.

## Cómo generarlo

```powershell
python tools/exportar_agregados.py C:\projects\sp\SuchelProquimia_v2.db
```

| Opción               | Qué hace                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `--importe original` | Usa el importe líquido tal cual. Por defecto (`ajustado`) multiplica por 24 los ejercicios anteriores a 2021, como `ImporteLiquidoR`. |
| `--min-clientes N`   | Umbral para juntar grupos chicos en "Otros" (por defecto 3).                                                                          |
| `--top-productos N`  | Productos que se muestran aparte (por defecto 60).                                                                                    |
| `--salida RUTA`      | Otro archivo de salida.                                                                                                               |

Solo usa la biblioteca estándar de Python 3.9 o más nuevo.

## Dónde vive cada archivo

| Archivo                        | Qué es                                                    | ¿En git?                     |
| ------------------------------ | --------------------------------------------------------- | ---------------------------- |
| `data/ejemplo.json`            | Datos inventados (`npm run data:ejemplo` lo regenera)     | Sí                           |
| `data/resumen.json`            | Datos reales                                              | **No**, está en `.gitignore` |
| `src/generated/analytics.json` | Copia que usa la app; la escribe `tools/prepare-data.mjs` | No                           |

`tools/prepare-data.mjs` corre solo antes de `dev`, `build`, `lint`, `typecheck` y las pruebas: usa `data/resumen.json` si existe y, si no, el ejemplo. La CI de GitHub y Vercel nunca ven los datos reales, así que las publicaciones llevan el ejemplo.

## Subirlo a Supabase

El panel publicado lee el resumen más reciente de la tabla `analytics_snapshots` de Supabase. Esa tabla tiene RLS sin políticas: solo el servidor, con la clave secreta, puede leerla. Si no hay ninguno subido o Supabase no está configurado, muestra la copia incluida en la publicación (el ejemplo, con su aviso).

**Una sola vez**, crea `.env.local` en la carpeta del repo (git lo ignora) con las mismas dos variables que pusiste en Vercel:

```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
```

Salen de Supabase → **Project Settings** → **API Keys**. No uses la clave `sb_publishable_`. Con este archivo, `npm run dev` también usa tu Supabase.

**Cada vez:**

```powershell
npm run datos:subir
```

Sube `data/resumen.json` (o la ruta que le pases después de `--`). Antes revisa que el archivo tenga la forma correcta y que no sea el ejemplo; si algo falla, no sube nada. El panel muestra el nuevo resumen en la siguiente carga, sin volver a publicar. Los resúmenes anteriores quedan guardados en la tabla.

## Actualizar los datos

1. Actualiza la base v2 en tu PC.
2. Vuelve a correr `tools/exportar_agregados.py`.
3. Súbelo: `npm run datos:subir`.
