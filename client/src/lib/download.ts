// Real downloads from the browser (no server needed): statements as CSV, files as their stand-ins.

function save(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Rows to a CSV file that opens in Excel / Sheets (UTF-8 with BOM so ₹ shows correctly). */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  save(name, new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
}

/**
 * Shared files are names only until uploads are wired (see PROJECT_GUIDE → Known gaps), so the
 * download is a small note standing in for the file, named after it.
 */
export function downloadStandIn(fileName: string, from: string) {
  save(`${fileName}.txt`, new Blob([`${fileName}\n\nShared by ${from} on Quicklee.\nThe original file downloads here once file storage is connected.\n`], { type: "text/plain;charset=utf-8" }));
}
