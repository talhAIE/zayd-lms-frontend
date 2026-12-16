/** Saudi contact number. Never infer a missing digit. */
export function normalizeSaudiMobile(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let n = value
    .trim()
    .replace(/[٠-٩۰-۹]/g, (c) =>
      String(c.charCodeAt(0) - (c <= "٩" ? 0x660 : 0x6f0)),
    )
    .replace(/[ ()-]/g, "");
  if (n.startsWith("+966")) n = n.slice(4);
  else if (n.startsWith("00966") && n.length === 14) n = n.slice(5);
  else if (n.startsWith("966") && n.length === 12) n = n.slice(3);
  else if (n.startsWith("0") && n.length === 10) n = n.slice(1);
  return /^[0-9]{9}$/.test(n) ? "+966" + n : null;
}
