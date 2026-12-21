import { expect, test } from "bun:test";
import config from "../../next.config.mjs";

test("legacy bookmarks open the corresponding workspace or client sheet", async () => {
  const redirects = await config.redirects();
  for (const sheet of ["projects", "chats", "clients", "leads", "money", "tools", "marketing", "documents", "team", "settings", "profile"]) {
    expect(redirects).toContainEqual({ source: `/${sheet}`, destination: `/?sheet=${sheet}`, permanent: false });
  }
  for (const sheet of ["projects", "documents", "payments", "messages", "meetings"]) {
    expect(redirects).toContainEqual({ source: `/client/${sheet}`, destination: `/client?sheet=${sheet}`, permanent: false });
  }
});
