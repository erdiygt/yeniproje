"use server";

import { revalidatePath, updateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog-data";
import { z } from "zod";
import { auth } from "@/lib/auth";
import {
  createProduct,
  updateProduct,
  deleteProduct,
  getProductById,
} from "@/services/product.service";
import { getCategoryBySlug } from "@/services/category.service";
import { isReservedRootSlug } from "@/lib/catalog-paths";
import {
  SLUG_ERROR_MESSAGE,
  SLUG_PATTERN,
  assertAllowedMediaUrls,
} from "@/lib/catalog-validation";
import type { Product, ProductFormData } from "@/types";

function hasTextContent(value: string): boolean {
  return value.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim().length > 0;
}

function normalizeOptional(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

const productDataSchema = z.object({
  title: z.string().trim().min(1, "Başlık gereklidir").max(200),
  slug: z
    .string()
    .trim()
    .min(1, "Slug gereklidir")
    .max(200)
    .regex(SLUG_PATTERN, SLUG_ERROR_MESSAGE),
  shortDescription: z.string().optional(),
  content: z
    .string()
    .min(1, "İçerik gereklidir")
    .refine(hasTextContent, { message: "İçerik gereklidir" }),
  coverImage: z.string().optional(),
  gallery: z.array(z.string().min(1)).optional(),
  price: z.string().optional(),
  categoryIds: z.array(z.string().min(1)).optional(),
  status: z.enum(["draft", "published"]),
  publishedAt: z.string().optional(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
});

async function requireAuth() {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    throw new Error("Bu işlem için yetkiniz bulunmuyor.");
  }
  return session;
}

function validateProductData(data: ProductFormData) {
  const normalized: ProductFormData = {
    title: data.title.trim(),
    slug: data.slug.trim().toLowerCase(),
    shortDescription: normalizeOptional(data.shortDescription),
    content: data.content,
    coverImage: normalizeOptional(data.coverImage),
    gallery: (data.gallery ?? []).filter((url) => url.trim().length > 0),
    price: normalizeOptional(data.price),
    categoryIds: Array.from(
      new Set((data.categoryIds ?? []).map((id) => id.trim()).filter(Boolean))
    ),
    status: data.status,
    publishedAt: normalizeOptional(data.publishedAt),
    seoTitle: normalizeOptional(data.seoTitle),
    seoDescription: normalizeOptional(data.seoDescription),
  };

  if (normalized.status === "published" && !normalized.publishedAt) {
    normalized.publishedAt = new Date().toISOString();
  }

  const result = productDataSchema.safeParse(normalized);
  if (!result.success) {
    const slugIssue = result.error.issues.find((issue) => issue.path[0] === "slug");
    throw new Error(
      slugIssue?.message ||
        "Geçersiz form verisi. Lütfen zorunlu alanları kontrol edin."
    );
  }

  assertAllowedMediaUrls([
    result.data.coverImage,
    ...(result.data.gallery ?? []),
  ]);

  return result.data;
}

async function assertProductSlugAvailable(slug: string) {
  if (isReservedRootSlug(slug)) {
    throw new Error(
      "Bu slug sistem tarafından kullanılıyor. Lütfen farklı bir slug seçin."
    );
  }

  const category = await getCategoryBySlug(slug);
  if (category) {
    throw new Error(
      "Bu slug bir kategori tarafından kullanılıyor. Lütfen farklı bir slug seçin."
    );
  }
}

function revalidateProductPaths(
  slug?: string | null,
  categorySlugs: string[] = [],
  previousSlug?: string | null,
  previousCategorySlugs: string[] = []
) {
  updateTag(CATALOG_TAG);
  revalidatePath("/");
  revalidatePath("/", "layout");
  revalidatePath("/urunler");
  revalidatePath("/admin/products");

  for (const value of new Set(
    [slug, previousSlug, ...categorySlugs, ...previousCategorySlugs].filter(
      (item): item is string => Boolean(item)
    )
  )) {
    revalidatePath(`/${value}`);
  }
}

function categorySlugsOf(product: Product): string[] {
  return product.categories.map((category) => category.slug);
}

function mapPrismaCatalogError(error: unknown): never {
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  ) {
    const code = (error as { code: string }).code;
    if (code === "P2002") {
      throw new Error("Bu slug zaten kullanılıyor. Lütfen farklı bir slug seçin.");
    }
    if (code === "P2003" || code === "P2025") {
      throw new Error("Seçilen kategori geçersiz.");
    }
  }
  throw error;
}

export async function createProductAction(data: ProductFormData) {
  await requireAuth();
  const validated = validateProductData(data);
  await assertProductSlugAvailable(validated.slug);
  try {
    const product = await createProduct(validated);
    revalidateProductPaths(product.slug, categorySlugsOf(product));
    return product;
  } catch (error) {
    mapPrismaCatalogError(error);
  }
}

export async function updateProductAction(id: string, data: ProductFormData) {
  await requireAuth();
  if (!id?.trim()) {
    throw new Error("Geçersiz form verisi.");
  }

  const existing = await getProductById(id);
  if (!existing) {
    throw new Error("Ürün bulunamadı.");
  }

  const validated = validateProductData(data);
  await assertProductSlugAvailable(validated.slug);
  try {
    const product = await updateProduct(id, validated);
    revalidateProductPaths(
      product.slug,
      categorySlugsOf(product),
      existing.slug,
      categorySlugsOf(existing)
    );
    return product;
  } catch (error) {
    mapPrismaCatalogError(error);
  }
}

export async function deleteProductAction(id: string) {
  await requireAuth();
  if (!id?.trim()) {
    throw new Error("Geçersiz form verisi.");
  }

  const existing = await getProductById(id);
  if (!existing) {
    throw new Error("Ürün bulunamadı.");
  }

  await deleteProduct(id);
  revalidateProductPaths(existing.slug, categorySlugsOf(existing));
}
