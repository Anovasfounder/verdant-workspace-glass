export function navigateSheet(id: string | null, { replace }: { replace: boolean }) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("sheet", id);
  else url.searchParams.delete("sheet");
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}
