// Converts the mini-markup in data/*.mjs into the HTML used by Category.content
// and reports word counts. Usage: node scripts/category-import/build.mjs
import { readdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

const DATA_DIR = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "data");

function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inline(value) {
  return escapeHtml(value)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/{{(.+?)}}/g, "<code>$1</code>");
}

export function toHtml(markup) {
  const lines = markup.split("\n").map((line) => line.trim()).filter(Boolean);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("### ")) out.push(`<h3>${inline(line.slice(4))}</h3>`);
    else if (line.startsWith("## ")) out.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (line.startsWith("Q: ")) {
      const answer = lines[i + 1]?.startsWith("A: ") ? lines[++i].slice(3) : "";
      out.push(`<p><strong>${inline(line.slice(3))}</strong><br>${inline(answer)}</p>`);
    } else out.push(`<p>${inline(line)}</p>`);
  }
  return out.join("");
}

export function countWords(html) {
  return html.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length;
}

export async function loadAll() {
  const files = (await readdir(DATA_DIR)).filter((f) => f.endsWith(".mjs")).sort();
  const all = [];
  for (const file of files) {
    const mod = await import(pathToFileURL(path.join(DATA_DIR, file)).href);
    for (const item of mod.default) all.push({ ...item, file, html: toHtml(item.content) });
  }
  return all;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = await loadAll();
  let short = 0;
  for (const item of all) {
    const words = countWords(item.html);
    if (words < 500) short++;
    console.log(`${words < 500 ? "KISA" : "ok  "} ${String(words).padStart(4)}  ${item.name}  (${item.file})`);
  }
  const slugs = all.map((i) => i.slug);
  const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i);
  console.log(`\n${all.length} kategori, ${short} tanesi 500 kelimenin altında, yinelenen slug: ${dupes.join(", ") || "yok"}`);
}
