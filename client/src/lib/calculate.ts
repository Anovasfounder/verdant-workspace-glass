/**
 * Works out a sum typed on the calculator ("2×5−1", "500%"), to two decimals. Read by hand
 * because the site's security policy blocks running text as code. An operator left at the end is
 * ignored, so the running total stays up while typing. Null when it isn't a sum yet.
 */
export function calculate(text: string): string | null {
  const s = text.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\s/g, "").replace(/[-+*/]+$/, "");
  const tokens = s.match(/\d+\.?\d*|\.\d+|[-+*/%]/g) ?? [];
  if (!tokens.length || tokens.join("") !== s) return null;
  let at = 0;
  const value = (): number => {
    const t = tokens[at++];
    if (t === "-") return -value();
    if (t === "+") return value();
    let n = Number(t);
    while (tokens[at] === "%") { at++; n /= 100; }
    return n;
  };
  const product = (): number => {
    let n = value();
    while (tokens[at] === "*" || tokens[at] === "/") n = tokens[at++] === "*" ? n * value() : n / value();
    return n;
  };
  let total = product();
  while (tokens[at] === "+" || tokens[at] === "-") total = tokens[at++] === "+" ? total + product() : total - product();
  return at === tokens.length && Number.isFinite(total) ? String(Math.round(total * 100) / 100) : null;
}
