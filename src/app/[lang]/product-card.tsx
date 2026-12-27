import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Product } from "@/lib/catalog/types";

export function ProductCard({
  lang,
  product,
  sectorName,
  labels,
}: {
  lang: Locale;
  product: Product;
  sectorName: string;
  labels: Dictionary["catalog"];
}) {
  return (
    <li className="card">
      <p className="card-sector">{sectorName}</p>
      <h2 className="card-title">
        <Link href={`/${lang}/catalogo/${product.slug}`}>{product.name}</Link>
      </h2>
      <p className="card-type">{product.type}</p>
      <p className="card-summary">{product.summary}</p>
      <p className="card-tags">
        <span className={product.inStores ? "tag tag-ok" : "tag"}>
          {product.inStores ? labels.inStores : labels.onRequest}
        </span>
        {product.isNew ? <span className="tag tag-new">{labels.isNew}</span> : null}
        {product.presentations.length > 0 ? (
          <span className="tag">{product.presentations.join(" · ")}</span>
        ) : null}
      </p>
    </li>
  );
}
