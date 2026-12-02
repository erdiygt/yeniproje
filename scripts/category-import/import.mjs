// Adds the categories in data/*.mjs to the database. Only INSERTS — never updates or deletes.
// Anything whose slug or name already exists (as a category), or whose slug is used by a
// product or is reserved, is skipped and reported.
//
//   node scripts/category-import/import.mjs                    -> dry run (no writes)
//   node scripts/category-import/import.mjs --apply --status=draft|published
//
// With --apply, all existing categories are first backed up to backups/categories-<time>.json.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { loadAll, countWords } from "./build.mjs";

const RESERVED = new Set([
  "admin", "api", "blog", "urunler", "login", "images", "brands", "fonts", "icons",
  "manifest.webmanifest", "robots.txt", "sitemap.xml", "icon.png", "apple-icon.png",
  "favicon.ico", "_next",
]);

const apply = process.argv.includes("--apply");
const statusArg = process.argv.find((a) => a.startsWith("--status="))?.split("=")[1];
if (apply && !["draft", "published"].includes(statusArg)) {
  console.error("--apply ile birlikte --status=draft veya --status=published verilmelidir.");
  process.exit(1);
}

const normalize = (value) =>
  value
    .toLocaleLowerCase("tr")
    .replace(/\s+abs beyni( modelleri)?$/, "")
    .replace(/\s+/g, " ")
    .trim();

const prisma = new PrismaClient();
try {
  const items = await loadAll();
  const existing = await prisma.category.findMany();
  const productSlugs = new Set(
    (await prisma.product.findMany({ select: { slug: true } })).map((p) => p.slug)
  );
  const existingSlugs = new Set(existing.map((c) => c.slug));
  const existingNames = new Map(existing.map((c) => [normalize(c.name), c.name]));

  const toCreate = [];
  const skipped = [];
  for (const item of items) {
    const words = countWords(item.html);
    if (words < 500) skipped.push([item.name, `metin kısa (${words} kelime)`]);
    else if (RESERVED.has(item.slug)) skipped.push([item.name, "ayrılmış slug"]);
    else if (existingSlugs.has(item.slug)) skipped.push([item.name, `slug zaten var: ${item.slug}`]);
    else if (existingNames.has(normalize(item.name)))
      skipped.push([item.name, `kategori zaten var: ${existingNames.get(normalize(item.name))}`]);
    else if (productSlugs.has(item.slug)) skipped.push([item.name, `bir ürün bu slug'ı kullanıyor: ${item.slug}`]);
    else toCreate.push(item);
  }

  console.log(`Mevcut kategori: ${existing.length}`);
  console.log(`Eklenecek: ${toCreate.length}`);
  console.log(`Atlanacak: ${skipped.length}`);
  for (const [name, reason] of skipped) console.log(`  - ${name}: ${reason}`);

  if (!apply) {
    console.log("\nKuru çalıştırma: veritabanına hiçbir şey yazılmadı.");
  } else {
    const dir = path.join(process.cwd(), "backups");
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `categories-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    await writeFile(file, JSON.stringify(existing, null, 2), "utf-8");
    console.log(`\nYedek: ${file}`);

    const result = await prisma.category.createMany({
      data: toCreate.map((item) => ({
        name: item.name,
        slug: item.slug,
        description: `<p>${item.description}</p>`,
        content: item.html,
        seoTitle: item.seoTitle,
        seoDescription: item.seoDescription,
        status: statusArg,
        sortOrder: 0,
      })),
      skipDuplicates: true,
    });
    const after = await prisma.category.count();
    console.log(`Eklendi: ${result.count}. Toplam kategori: ${existing.length} -> ${after}`);
  }
} finally {
  await prisma.$disconnect();
}
