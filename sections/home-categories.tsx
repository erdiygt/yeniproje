import Link from "next/link";
import { SectionHeading } from "@/components/common/section-heading";
import { categoryPath } from "@/lib/catalog-paths";
import type { Category } from "@/types";

const MAX_CATEGORIES = 20;

interface HomeCategoriesSectionProps {
  categories: Category[];
}

export function HomeCategoriesSection({ categories }: HomeCategoriesSectionProps) {
  const visible = categories.slice(0, MAX_CATEGORIES);

  if (visible.length === 0) {
    return null;
  }

  return (
    <section
      id="kategoriler"
      className="section-padding scroll-mt-[72px] bg-[#F7F9FC]"
      aria-labelledby="home-categories-heading"
    >
      <div className="container-site">
        <div className="mb-10 flex flex-col items-center text-center lg:mb-12">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
            Kategoriler
          </p>
          <SectionHeading id="home-categories-heading">
            ABS Beyni Kategorileri
          </SectionHeading>
        </div>

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {visible.map((category) => (
            <li key={category.id}>
              <Link
                href={categoryPath(category.slug)}
                className="group flex h-full items-center justify-between gap-3 rounded-xl border border-border bg-white px-5 py-4 transition-colors hover:border-[#FE4203]"
              >
                <span className="font-display text-sm font-semibold text-[#101214] transition-colors group-hover:text-[#FE4203] sm:text-base">
                  {category.name}
                </span>
                {typeof category._count?.products === "number" && (
                  <span className="shrink-0 rounded-full bg-[#F7F9FC] px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    {category._count.products}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>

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
