// Adds the products in data/*.mjs to the database. Only INSERTS — never updates or deletes.
// A product is skipped when its slug already exists, its title is over 80 characters,
// or one of its categories does not exist.
//
//   node scripts/product-import/import.mjs                 -> dry run (no writes)
//   node scripts/product-import/import.mjs --apply         -> backup, then insert as published
//
// With --apply, all existing products are first backed up to backups/products-<time>.json.
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { toHtml, countWords } from "../category-import/build.mjs";

const TURKISH = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", İ: "i", Ö: "o", Ş: "s", Ü: "u" };
// Same rules as utils/slugify.ts, plus collapsing repeated dashes.
const slugify = (text) =>
  text
    .split("")
    .map((c) => TURKISH[c] || c)
    .join("")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");

const apply = process.argv.includes("--apply");
const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "data");

const items = [];
for (const file of (await readdir(dataDir)).filter((f) => f.endsWith(".mjs")).sort()) {
  const mod = await import(pathToFileURL(path.join(dataDir, file)).href);
  for (const item of mod.default) items.push({ ...item, file, slug: item.slug ?? slugify(item.title) });
}

const prisma = new PrismaClient();
try {
  const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const existingSlugs = new Set((await prisma.product.findMany({ select: { slug: true } })).map((p) => p.slug));

  const toCreate = [];
  const skipped = [];
  for (const item of items) {
    const catSlugs = item.categories.map((c) => `${c}-abs-beyni-modelleri`);
    const missing = catSlugs.filter((s) => !categoryBySlug.has(s));
    if (item.title.length > 80) skipped.push([item.title, `başlık ${item.title.length} karakter`]);
    else if (existingSlugs.has(item.slug)) skipped.push([item.title, `slug zaten var: ${item.slug}`]);
    else if (missing.length) skipped.push([item.title, `kategori yok: ${missing.join(", ")}`]);
    else {
      existingSlugs.add(item.slug);
      toCreate.push({ ...item, categoryIds: catSlugs.map((s) => categoryBySlug.get(s)) });
    }
  }

  for (const item of toCreate) {
    const html = toHtml(item.content);
    console.log(
      `+ [${item.title.length}] ${item.title}\n    ${item.slug} | ${countWords(html)} kelime | seoTitle ${item.seoTitle.length} | seoDesc ${item.seoDescription.length} | ${item.categories.length} kategori`
    );
  }
  console.log(`\nEklenecek: ${toCreate.length}  Atlanacak: ${skipped.length}`);
  for (const [title, reason] of skipped) console.log(`  - ${title}: ${reason}`);

  if (!apply) {
    console.log("\nKuru çalıştırma: veritabanına hiçbir şey yazılmadı.");
  } else {
    const before = await prisma.product.findMany({ include: { categories: { select: { id: true } } } });
    const dir = path.join(process.cwd(), "backups");
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `products-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    await writeFile(file, JSON.stringify(before, null, 2), "utf-8");
    console.log(`\nYedek: ${file}`);

    // Stagger publish times by one second so the listed order is stable.
    const start = Date.now();
    let created = 0;
    for (const [i, item] of toCreate.entries()) {
      await prisma.product.create({
        data: {
          title: item.title,
          slug: item.slug,
          shortDescription: item.shortDescription,
          content: toHtml(item.content),
          seoTitle: item.seoTitle,
          seoDescription: item.seoDescription,
          status: "published",
          publishedAt: new Date(start - (toCreate.length - i) * 1000),
          gallery: [],
          categoryId: item.categoryIds[0],
          categories: { connect: item.categoryIds.map((id) => ({ id })) },
        },
      });
      created++;
    }
    const after = await prisma.product.count();
    console.log(`Eklendi: ${created}. Toplam ürün: ${before.length} -> ${after}`);
  }
} finally {
  await prisma.$disconnect();
}
