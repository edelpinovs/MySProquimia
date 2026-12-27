# Catálogo público

El catálogo, las soluciones por sector y la página de dónde comprar se generan desde tres archivos JSON. Se editan a mano y se validan al compilar: si falta un campo o una solución nombra un producto que no existe, `npm run check` falla.

| Archivo                               | Qué tiene                                                                                     |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `content/catalogo/productos.json`     | Un objeto por producto                                                                        |
| `content/catalogo/soluciones.json`    | Los 8 sectores, en el orden en que se muestran, con sus tareas y los productos de cada una    |
| `content/catalogo/donde-comprar.json` | Tienda en línea, sitio oficial y mapa de puntos de venta (todas las direcciones con https://) |

## Campos de un producto

| Campo           | Obligatorio         | Ejemplo                                                                                                   |
| --------------- | ------------------- | --------------------------------------------------------------------------------------------------------- |
| `slug`          | sí                  | `supervix` (minúsculas y guiones; es la dirección de la ficha)                                            |
| `name`          | sí                  | `SUPERVIX`                                                                                                |
| `type`          | sí                  | `Desengrasante en frío`                                                                                   |
| `sector`        | sí                  | `cocinas`, `banos`, `amas-de-llave`, `lavanderia`, `piscinas`, `suelos`, `multiusos` o `higiene-personal` |
| `summary`       | sí                  | Una o dos frases                                                                                          |
| `features`      | no                  | Lista de características                                                                                  |
| `usage`         | no                  | Modo de uso o dosis                                                                                       |
| `presentations` | sí (puede ir vacía) | `["1 kg", "5 kg"]`                                                                                        |
| `packs`         | no                  | `["12 × 1 kg (caja)"]`                                                                                    |
| `inStores`      | sí                  | `true` si se vende en las tiendas                                                                         |
| `isNew`         | no                  | `true` para marcarlo como nuevo                                                                           |

Cada producto tiene que aparecer en al menos una tarea de `soluciones.json` (lo comprueba una prueba).

## Qué no va aquí

El repositorio es público. No se ponen precios, datos de clientes ni cifras de ventas. Una prueba falla si aparece algo con forma de precio.

## De dónde salió

Primera versión tomada del catálogo de la empresa en Notion (base `DB.ProductosCatalogo`) el 27 de diciembre de 2026: 38 fichas, de las que se publican 35. RINA, CICLON y FLOPP DUO quedaron fuera porque en Notion siguen como borrador. Varias fichas de Notion tienen presentaciones que no coinciden con el embalaje; aquí se usó el embalaje. Las frases genéricas o sin comprobar (por ejemplo, porcentajes de virus eliminados) se dejaron fuera.

## Pendiente

- Fotos de los productos, con permiso de uso, para `public/catalogo/`.
- Fichas técnicas y de seguridad en PDF para enlazarlas desde cada producto.
- Confirmar la tienda en línea, el sitio oficial y el mapa de puntos de venta, o una lista de tiendas.
- Traducir al inglés los textos de producto (hoy se muestran en español con un aviso).
