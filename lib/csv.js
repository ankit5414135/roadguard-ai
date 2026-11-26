// Turns report rows into CSV text. Two safety rules:
//  1. Quotes, commas and line breaks are escaped (RFC 4180).
//  2. A text cell that starts with = + - @ (or a tab / carriage return) could run as a formula when the file is
//     opened in Excel or Sheets ("CSV injection"), so a ' is put in front. Numbers are written as they are.

export function csvCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(columns, rows) {
  const lines = [columns.map((c) => csvCell(c.label)).join(",")];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c.key])).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n"; // BOM so Excel reads UTF-8 (₹, Hindi names) correctly
}
