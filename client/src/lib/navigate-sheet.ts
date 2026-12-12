/** Opens a sheet (`?sheet=`); `chat` also opens that client's conversation in Chats. */
export function navigateSheet(id: string | null, { replace, chat }: { replace: boolean; chat?: string }) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("sheet", id);
  else url.searchParams.delete("sheet");
  if (chat) url.searchParams.set("chat", chat);
  else url.searchParams.delete("chat");
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}
