import { expect, test } from "bun:test";
import config from "../../next.config.mjs";

test("legacy bookmarks open the corresponding workspace or client sheet", async () => {
  const redirects = await config.redirects();
  for (const sheet of ["chats", "clients", "leads", "money", "tools"]) {
    expect(redirects).toContainEqual({ source: `/${sheet}`, destination: `/?sheet=${sheet}`, permanent: false });
  }
  for (const sheet of ["documents", "payments"]) {
    expect(redirects).toContainEqual({ source: `/client/${sheet}`, destination: `/client?sheet=${sheet}`, permanent: false });
  }
});
