#!/usr/bin/env python3
"""Genera data/resumen.json para el panel de analítica a partir de SuchelProquimia_v2.db.

Corre en tu PC. Abre la base en solo lectura y escribe SOLO totales:
por mes, por año, por familia, producto, mercado, zona y provincia.
No escribe nombres ni códigos de clientes, ni números de factura.

Uso (PowerShell, desde la carpeta del repo):
    python tools/exportar_agregados.py C:\\projects\\sp\\SuchelProquimia_v2.db

Opciones:
    --salida RUTA        archivo de salida (por defecto data/resumen.json, que git ignora)
    --importe original   usa ImporteLiquido tal cual; por defecto "ajustado" multiplica
                         por 24 los ejercicios anteriores a 2021, como ImporteLiquidoR
    --min-clientes N     agrupa en "Otros" los grupos con menos de N clientes (por defecto 3)
    --top-productos N    productos que se listan aparte (por defecto 60)

Solo usa la biblioteca estándar de Python 3.9+.
"""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

OTROS = "Otros"
SIN_ASIGNAR = "Sin asignar"


def conectar(ruta: Path) -> sqlite3.Connection:
    if not ruta.is_file():
        sys.exit(f"No encuentro la base: {ruta}")
    con = sqlite3.connect(f"{ruta.resolve().as_uri()}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    return con


def columnas(con: sqlite3.Connection, tabla: str) -> set[str]:
    return {r[1] for r in con.execute(f'PRAGMA table_info("{tabla}")')}


def tablas(con: sqlite3.Connection) -> set[str]:
    return {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type IN ('table', 'view')")}


def texto(v) -> str:
    s = (str(v).strip() if v is not None else "")
    return s or SIN_ASIGNAR


def catalogo(con, tabla: str, clave: str, nombre: str) -> dict:
    """{código: nombre} de una tabla de catálogo, o {} si no existe."""
    if tabla not in tablas(con) or not {clave, nombre} <= columnas(con, tabla):
        return {}
    return {r[0]: texto(r[1]) for r in con.execute(f'SELECT "{clave}", "{nombre}" FROM "{tabla}"')}


def mapa_clientes(con) -> dict[str, dict[str, str]]:
    """Por cliente unificado: mercado, zona y provincia (no se escriben en la salida)."""
    if "clientes" not in tablas(con):
        return {}
    cc = columnas(con, "clientes")
    mercados = catalogo(con, "mercados", "CodMercado", "Mercado")
    zonas = catalogo(con, "zonas_geograficas", "Codigo", "Zona Geografica")
    sel = ["codigo_cliente"]
    for c in ("CodigoComisionista3_", "CodigoJefeZona_", "Provincia"):
        sel.append(f'"{c}"' if c in cc else "NULL")
    mapa = {}
    for cod, mer, zon, prov in con.execute(f"SELECT {', '.join(sel)} FROM clientes"):
        if cod is None or cod in mapa:
            continue
        mapa[cod] = {
            "markets": mercados.get(mer, texto(None)),
            "zones": zonas.get(zon, texto(None)),
            "provinces": texto(prov),
        }
    return mapa


def a_desglose(valores: dict, clientes: dict, min_clientes: int, top: int | None) -> list[dict]:
    """valores[nombre][año] = importe; clientes[nombre] = set de clientes. Pliega grupos chicos en Otros."""
    filas = []
    otros = defaultdict(float)
    for nombre, por_anio in valores.items():
        if len(clientes.get(nombre, ())) < min_clientes and nombre != SIN_ASIGNAR:
            for a, v in por_anio.items():
                otros[a] += v
            continue
        filas.append({"name": nombre, "total": round(sum(por_anio.values()), 2),
                      "byYear": {str(a): round(v, 2) for a, v in sorted(por_anio.items())}})
    filas.sort(key=lambda f: -f["total"])
    if top is not None and len(filas) > top:
        for f in filas[top:]:
            for a, v in f["byYear"].items():
                otros[int(a)] += v
        filas = filas[:top]
    if otros:
        filas.append({"name": OTROS, "total": round(sum(otros.values()), 2),
                      "byYear": {str(a): round(v, 2) for a, v in sorted(otros.items())}})
    return filas


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("base", type=Path, help="ruta a SuchelProquimia_v2.db")
    p.add_argument("--salida", type=Path, default=Path(__file__).resolve().parent.parent / "data" / "resumen.json")
    p.add_argument("--importe", choices=["ajustado", "original"], default="ajustado")
    p.add_argument("--min-clientes", type=int, default=3)
    p.add_argument("--top-productos", type=int, default=60)
    a = p.parse_args()

    con = conectar(a.base)
    if "lineas_factura" not in tablas(con):
        sys.exit("La base no tiene la tabla lineas_factura: ¿es la v2 creada con migrar_v2.py?")

    imp = ("CASE WHEN l.ejercicio < 2021 THEN l.importe_liquido * 24 ELSE l.importe_liquido END"
           if a.importe == "ajustado" else "l.importe_liquido")
    nota = ("Importe líquido; los ejercicios anteriores a 2021 van multiplicados por 24, como ImporteLiquidoR."
            if a.importe == "ajustado" else "Importe líquido tal como está en las facturas.")
    tiene_fam = "familias" in tablas(con)
    fam_join = "LEFT JOIN familias f ON f.codigo = l.codigo_familia" if tiene_fam else ""
    fam_col = "f.nombre" if tiene_fam else "NULL"

    # Una sola pasada agrupada; los clientes solo se usan para contar y para el umbral.
    sql = f"""
        SELECT l.ejercicio AS anio, substr(l.fecha, 1, 7) AS mes, l.codigo_cliente AS cli,
               {fam_col} AS familia, l.producto AS producto,
               SUM({imp}) AS importe, COUNT(*) AS lineas, SUM(COALESCE(l.unidades, 0)) AS unidades
        FROM lineas_factura l {fam_join}
        WHERE l.ejercicio IS NOT NULL
        GROUP BY 1, 2, 3, 4, 5"""

    clientes = mapa_clientes(con)
    mes = defaultdict(lambda: [0.0, 0, set()])
    anio = defaultdict(lambda: [0.0, 0, set(), 0.0])
    grupos = {k: (defaultdict(lambda: defaultdict(float)), defaultdict(set))
              for k in ("families", "products", "markets", "zones", "provinces")}
    total_importe = 0.0
    total_lineas = 0

    for r in con.execute(sql):
        y, m, cli, v = int(r["anio"]), r["mes"], r["cli"], r["importe"] or 0.0
        total_importe += v
        total_lineas += r["lineas"]
        if m and len(m) == 7:
            mes[m][0] += v
            mes[m][1] += r["lineas"]
            mes[m][2].add(cli)
        anio[y][0] += v
        anio[y][1] += r["lineas"]
        anio[y][2].add(cli)
        anio[y][3] += r["unidades"] or 0.0
        info = clientes.get(cli, {})
        nombres = {"families": texto(r["familia"]), "products": texto(r["producto"]),
                   "markets": info.get("markets", SIN_ASIGNAR), "zones": info.get("zones", SIN_ASIGNAR),
                   "provinces": info.get("provinces", SIN_ASIGNAR)}
        for k, n in nombres.items():
            grupos[k][0][n][y] += v
            grupos[k][1][n].add(cli)

    # Cuadre contra la base: la suma agrupada debe ser igual a la suma directa.
    directo = con.execute(f"SELECT SUM({imp}), COUNT(*) FROM lineas_factura l WHERE l.ejercicio IS NOT NULL").fetchone()
    if abs((directo[0] or 0) - total_importe) > 0.01 or directo[1] != total_lineas:
        sys.exit(f"No cuadra: agrupado {total_importe:,.2f} / {total_lineas:,} líneas vs base "
                 f"{directo[0] or 0:,.2f} / {directo[1]:,}. No se escribió nada.")

    salida = {
        "sample": False,
        "generatedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "amountNote": nota,
        "monthly": [{"month": k, "amount": round(v[0], 2), "lines": v[1], "customers": len(v[2])}
                    for k, v in sorted(mes.items())],
        "yearly": [{"year": k, "amount": round(v[0], 2), "lines": v[1], "customers": len(v[2]),
                    "units": round(v[3])} for k, v in sorted(anio.items())],
    }
    for k, (valores, cl) in grupos.items():
        top = a.top_productos if k == "products" else None
        salida[k] = a_desglose(valores, cl, a.min_clientes, top)

    a.salida.parent.mkdir(parents=True, exist_ok=True)
    a.salida.write_text(json.dumps(salida, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Escrito {a.salida} ({a.salida.stat().st_size / 1024:,.0f} KB)")
    print(f"  {total_lineas:,} líneas, importe {total_importe:,.2f} ({a.importe}), "
          f"ejercicios {min(anio)}–{max(anio)}")
    for k in grupos:
        print(f"  {k}: {len(salida[k])} grupos")
    print("No incluye nombres ni códigos de clientes. No lo subas a git (está en .gitignore).")


if __name__ == "__main__":
    main()
