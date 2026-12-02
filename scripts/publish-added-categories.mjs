// Sets to "published" ONLY the categories added on 2026-12-02 (not in the first backup).
// Products are not touched.
//
//   node scripts/publish-added-categories.mjs            -> dry run
//   node scripts/publish-added-categories.mjs --apply    -> backup current state, then publish
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const apply = process.argv.includes("--apply");
const dir = path.join(process.cwd(), "backups");
const original = JSON.parse(await readFile(path.join(dir, "categories-2026-12-02T09-07-55-434Z.json"), "utf-8"));
const originalIds = new Set(original.map((c) => c.id));

const prisma = new PrismaClient();
try {
  const categories = await prisma.category.findMany();
  const added = categories.filter((c) => !originalIds.has(c.id));
  const drafts = added.filter((c) => c.status !== "published");
  console.log(`Bugün eklenen kategori: ${added.length}, şu an taslak: ${drafts.length}`);

  if (!apply) {
    console.log("\nKuru çalıştırma: veritabanına hiçbir şey yazılmadı.");
  } else {
    await mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await writeFile(path.join(dir, `before-publish-categories-${stamp}.json`), JSON.stringify(categories, null, 2), "utf-8");
    console.log(`\nYedek: backups/before-publish-categories-${stamp}.json`);
    const r = await prisma.category.updateMany({ where: { id: { in: drafts.map((c) => c.id) } }, data: { status: "published" } });
    console.log(`Yayına alındı: ${r.count} kategori.`);
    console.log(`Yayındaki kategori: ${await prisma.category.count({ where: { status: "published" } })}, yayındaki ürün: ${await prisma.product.count({ where: { status: "published" } })}`);
  }
} finally {
  await prisma.$disconnect();
}
