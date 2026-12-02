import Link from "next/link";
import { SectionHeading } from "@/components/common/section-heading";
import { ProductCard } from "@/components/catalog/product-card";
import type { Product } from "@/types";

interface LatestProductsSectionProps {
  products: Product[];
}

export function LatestProductsSection({ products }: LatestProductsSectionProps) {
  if (products.length === 0) {
    return null;
  }

  return (
    <section
      id="son-urunler"
      className="section-padding scroll-mt-[72px] bg-white"
      aria-labelledby="latest-products-heading"
    >
      <div className="container-site">
        <div className="mb-10 flex flex-col items-center text-center lg:mb-12">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
            Yeni Eklenenler
          </p>
          <SectionHeading id="latest-products-heading">
            Son Eklenen Ürünler
          </SectionHeading>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} titleAs="h3" />
          ))}
        </div>

        <div className="mt-10 text-center">
          <Link
            href="/urunler"
            className="inline-flex items-center justify-center rounded-full border border-[#FE4203] px-6 py-3 font-text text-sm font-semibold text-[#FE4203] transition-colors hover:bg-[#FE4203] hover:text-white"
          >
            Tüm Ürünleri Gör
          </Link>
        </div>
      </div>
    </section>
  );
}
