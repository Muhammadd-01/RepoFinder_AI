/** Turn a collection into an awesome-list style Markdown document. */
export function collectionToMarkdown(collection) {
  const lines = [`# ${collection.name}`, ""];
  if (collection.description) lines.push(collection.description, "");
  const byLang = new Map();
  for (const r of collection.items ?? []) {
    const lang = r.primary_language || "Other";
    if (!byLang.has(lang)) byLang.set(lang, []);
    byLang.get(lang).push(r);
  }
  const groups = [...byLang.entries()].sort(([a], [b]) => (a === "Other") - (b === "Other") || a.localeCompare(b));
  for (const [lang, repos] of groups) {
    if (groups.length > 1) lines.push(`## ${lang}`, "");
    for (const r of repos) {
      const url = r.repository_url || `https://github.com/${r.repository_full_name}`;
      const desc = (r.description || "").replace(/\s+/g, " ").trim();
      lines.push(`- [${r.repository_full_name}](${url})${desc ? ` - ${desc}` : ""}`);
    }
    lines.push("");
  }
  lines.push(`_Exported from RepoFinder on ${new Date().toISOString().slice(0, 10)}._`, "");
  return lines.join("\n");
}

export function downloadText(filename, text, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "collection";
