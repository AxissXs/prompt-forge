/** Turn an arbitrary project/template name into a safe file-name stem. */
export function slugify(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.slice(0, 60) || "promptforge";
}

/** Download `text` as a file with a sanitized `filename`. */
export function downloadText(filename: string, text: string): void {
  const dot = filename.lastIndexOf(".");
  const stem = dot > 0 ? slugify(filename.slice(0, dot)) : slugify(filename);
  const ext = dot > 0 ? filename.slice(dot).replace(/[^\w.]/g, "") : ".txt";
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${stem}${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
