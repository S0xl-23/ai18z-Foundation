import { strToU8, zipSync } from "fflate";

/** Packs text files into one zip, inside a single folder. */
export function zipTextFiles(folder: string, files: readonly { path: string; text: string }[]): Blob {
  const entries: Record<string, Uint8Array> = {};
  for (const file of files) entries[`${folder}/${file.path}`] = strToU8(file.text);
  const bytes = zipSync(entries);
  return new Blob([bytes.slice().buffer], { type: "application/zip" });
}

/** Hands a file to the browser; call it straight from the click. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
