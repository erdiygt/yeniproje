// Sets to "draft" ONLY the categories and products added on 2026-12-02,
// i.e. those not present in the first backups taken before any insert.
//
//   node scripts/set-draft-added.mjs            -> dry run
//   node scripts/set-draft-added.mjs --apply    -> backup current state, then set draft
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const apply = process.argv.includes("--apply");
const dir = path.join(process.cwd(), "backups");
const read = async (f) => JSON.parse(await readFile(path.join(dir, f), "utf-8"));
const originalCategoryIds = new Set((await read("categories-2026-12-02T09-07-55-434Z.json")).map((c) => c.id));
const originalProductIds = new Set((await read("products-2026-12-02T09-39-06-970Z.json")).map((p) => p.id));

const prisma = new PrismaClient();
try {
  const categories = await prisma.category.findMany();
  const products = await prisma.product.findMany({ include: { categories: { select: { id: true } } } });
  const addedCategories = categories.filter((c) => !originalCategoryIds.has(c.id));
  const addedProducts = products.filter((p) => !originalProductIds.has(p.id));

  console.log(`Kategori: toplam ${categories.length}, korunacak ${categories.length - addedCategories.length}, taslağa çekilecek ${addedCategories.length}`);
  console.log(`Ürün: toplam ${products.length}, korunacak ${products.length - addedProducts.length}, taslağa çekilecek ${addedProducts.length}`);

  if (!apply) {
    console.log("\nKuru çalıştırma: veritabanına hiçbir şey yazılmadı.");
  } else {
    await mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await writeFile(path.join(dir, `before-draft-categories-${stamp}.json`), JSON.stringify(categories, null, 2), "utf-8");
    await writeFile(path.join(dir, `before-draft-products-${stamp}.json`), JSON.stringify(products, null, 2), "utf-8");
    console.log(`\nYedek: backups/before-draft-*-${stamp}.json`);

    const [c, p] = await prisma.$transaction([
      prisma.category.updateMany({ where: { id: { in: addedCategories.map((x) => x.id) } }, data: { status: "draft" } }),
      prisma.product.updateMany({ where: { id: { in: addedProducts.map((x) => x.id) } }, data: { status: "draft" } }),
    ]);
    console.log(`Taslağa çekildi: ${c.count} kategori, ${p.count} ürün.`);
    const stillPublishedOriginal = {
      categories: await prisma.category.count({ where: { id: { in: [...originalCategoryIds] }, status: "published" } }),
      products: await prisma.product.count({ where: { id: { in: [...originalProductIds] }, status: "published" } }),
    };
    console.log(`Eski içerikten yayında kalan: ${stillPublishedOriginal.categories} kategori, ${stillPublishedOriginal.products} ürün.`);
  }
} finally {
  await prisma.$disconnect();
}
