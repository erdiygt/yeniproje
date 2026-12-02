import { cache } from "react";
import { unstable_cache } from "next/cache";
import {
  getPublishedCategories,
  getCategoryBySlug,
} from "@/services/category.service";
import {
  getPublishedProducts,
  getPublishedProductsByCategory,
  getPublishedProductsByCategoryPage,
  getPublishedProductsPage,
  getProductBySlug,
  getRelatedProducts,
} from "@/services/product.service";
import type { Category, Product } from "@/types";

/**
 * Herkese açık katalog sorguları istekler arasında önbelleğe alınır.
 * Admin panelinden yapılan her ürün/kategori değişikliği bu etiketi
 * geçersiz kılar (actions/product.ts, actions/category.ts). Panel dışından
 * doğrudan veritabanına yapılan değişiklikler en geç CATALOG_REVALIDATE
 * saniye sonra görünür.
 */
export const CATALOG_TAG = "catalog";
const CATALOG_REVALIDATE = 600;

const cacheOptions = { tags: [CATALOG_TAG], revalidate: CATALOG_REVALIDATE };

// Önbellek değerleri JSON olarak saklanır; Date alanlarını geri çeviriyoruz.
function toDate(value: Date | string | null): Date | null {
  return value === null ? null : new Date(value);
}

function reviveProduct(product: Product): Product {
  return {
    ...product,
    publishedAt: toDate(product.publishedAt),
    createdAt: new Date(product.createdAt),
    updatedAt: new Date(product.updatedAt),
  };
}

function reviveCategory(category: Category): Category {
  return {
    ...category,
    createdAt: new Date(category.createdAt),
    updatedAt: new Date(category.updatedAt),
  };
}

const cachedPublishedProducts = unstable_cache(
  async (limit?: number) => getPublishedProducts(limit),
  ["catalog:published-products"],
  cacheOptions
);

const cachedPublishedProductsPage = unstable_cache(
  async (page: number, perPage: number) => getPublishedProductsPage(page, perPage),
  ["catalog:published-products-page"],
  cacheOptions
);

const cachedPublishedCategories = unstable_cache(
  async () => getPublishedCategories(),
  ["catalog:published-categories"],
  cacheOptions
);

const cachedCategoryBySlug = unstable_cache(
  async (slug: string) => getCategoryBySlug(slug),
  ["catalog:category-by-slug"],
  cacheOptions
);

const cachedProductsByCategory = unstable_cache(
  async (categoryId: string) => getPublishedProductsByCategory(categoryId),
  ["catalog:products-by-category"],
  cacheOptions
);

const cachedProductsByCategoryPage = unstable_cache(
  async (categoryId: string, page: number, perPage: number) =>
    getPublishedProductsByCategoryPage(categoryId, page, perPage),
  ["catalog:products-by-category-page"],
  cacheOptions
);

const cachedProductBySlug = unstable_cache(
  async (slug: string) => getProductBySlug(slug),
  ["catalog:product-by-slug"],
  cacheOptions
);

const cachedRelatedProducts = unstable_cache(
  async (slug: string, categoryId: string | null, limit: number) =>
    getRelatedProducts(slug, categoryId, limit),
  ["catalog:related-products"],
  cacheOptions
);

// React cache: aynı istek içinde (generateMetadata + sayfa) tek sorgu.
export const getPublishedProductsSafe = cache(
  async (limit?: number): Promise<Product[]> => {
    try {
      return (await cachedPublishedProducts(limit)).map(reviveProduct);
    } catch {
      return [];
    }
  }
);

export const getPublishedProductsPageSafe = cache(
  async (
    page: number,
    perPage: number
  ): Promise<{ products: Product[]; total: number }> => {
    try {
      const result = await cachedPublishedProductsPage(page, perPage);
      return { ...result, products: result.products.map(reviveProduct) };
    } catch {
      return { products: [], total: 0 };
    }
  }
);

export const getPublishedCategoriesSafe = cache(
  async (): Promise<Category[]> => {
    try {
      return (await cachedPublishedCategories()).map(reviveCategory);
    } catch {
      return [];
    }
  }
);

export const getCategoryBySlugSafe = cache(
  async (slug: string): Promise<Category | null> => {
    try {
      const category = await cachedCategoryBySlug(slug);
      return category ? reviveCategory(category) : null;
    } catch {
      return null;
    }
  }
);

export const getPublishedProductsByCategorySafe = cache(
  async (categoryId: string): Promise<Product[]> => {
    try {
      return (await cachedProductsByCategory(categoryId)).map(reviveProduct);
    } catch {
      return [];
    }
  }
);

export const getPublishedProductsByCategoryPageSafe = cache(
  async (
    categoryId: string,
    page: number,
    perPage: number
  ): Promise<{ products: Product[]; total: number }> => {
    try {
      const result = await cachedProductsByCategoryPage(categoryId, page, perPage);
      return { ...result, products: result.products.map(reviveProduct) };
    } catch {
      return { products: [], total: 0 };
    }
  }
);

export const getProductBySlugSafe = cache(
  async (slug: string): Promise<Product | null> => {
    try {
      const product = await cachedProductBySlug(slug);
      return product ? reviveProduct(product) : null;
    } catch {
      return null;
    }
  }
);

export const getRelatedProductsSafe = cache(
  async (
    slug: string,
    categoryId: string | null,
    limit = 3
  ): Promise<Product[]> => {
    try {
      return (await cachedRelatedProducts(slug, categoryId, limit)).map(reviveProduct);
    } catch {
      return [];
    }
  }
);
