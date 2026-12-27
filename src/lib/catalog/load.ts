import products from "../../../content/catalogo/productos.json";
import solutions from "../../../content/catalogo/soluciones.json";
import whereToBuy from "../../../content/catalogo/donde-comprar.json";
import { parseCatalog } from "./validate";

export const catalog = parseCatalog(products, solutions, whereToBuy);
