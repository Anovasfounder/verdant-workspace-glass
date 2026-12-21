// Run with a local demo server and Playwright Core available. No authenticated session is used.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3000");
assert(["localhost", "127.0.0.1"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];

async function check(mobile) {
  const page = await browser.newPage({
    baseURL: origin.origin, reducedMotion: "reduce", isMobile: mobile, hasTouch: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (error) => errors.push(error.message));
  const label = (text) => page.getByText(text, { exact: true }).filter({ visible: true }).first();
  const click = (text) => label(text).click();
  const go = (path) => page.goto(path, { waitUntil: "domcontentloaded" });
  const tools = () => go("/demo?sheet=tools");
  const trail = () => page.evaluate(() => JSON.parse(localStorage.getItem("verdant-pipeline:v1:account:demo")));
  const client = (id) => go("/demo/client?sheet=documents&doc=" + encodeURIComponent(id));

  await tools();
  if (!mobile) {
    for (const name of ["Proposal", "Contract", "Invoice", "Quotation", "Scope of work", "NDA", "Change request",
      "Payment receipt", "Payment reminder", "Onboarding brief", "Handover note", "Retainer agreement"]) {
      await click(name);
      await label("All tools").waitFor();
      if (!name.startsWith("Payment")) {
        const title = page.getByPlaceholder(name, { exact: true });
        await title.fill("Draft " + name);
        if (name === "Proposal") {
          const project = page.locator("select").filter({ has: page.getByText("No project", { exact: true }) });
          await project.selectOption("");
          await title.fill("Draft without project");
          assert.equal(await project.inputValue(), "");
        }
        await page.locator(".doc-paper").first().waitFor();
      }
      await click("All tools");
      await label("Document studio").waitFor();
      console.log("Opened and returned from", name);
    }
    const drafts = (await trail()).docs.filter((d) => d.title.startsWith("Draft "));
    assert.equal(drafts.length, 11);
    assert(drafts.every((d) => d.stage === "draft"));
  }
  const publish = async (kind) => {
    await click(kind);
    await page.getByPlaceholder(kind, { exact: true }).fill("QA " + kind);
    await click("Review & send");
    await click("Publish to portal");
    await page.locator('aside').getByText("Remind", { exact: true }).last().waitFor();
    const doc = (await trail()).docs.find((d) => d.title === "QA " + kind);
    assert.equal(doc.stage, "sent");
    return doc.id;
  };
  const invoice = await publish("Invoice");
  await page.locator("aside").getByText("Remind", { exact: true }).last().click();
  await click("Send to their portal");
  assert((await trail()).docs.find((d) => d.id === invoice).reminder.note);
  await client(invoice);
  await click("Continue to payment");
  await click("I've paid");
  await page.getByPlaceholder("e.g. 4321 8765 0912").fill("DEMO123");
  await click("Send to Arjun Studio");
  await label("Waiting for Arjun Studio to confirm").waitFor();
  assert.equal((await trail()).docs.find((d) => d.id === invoice).claim.ref, "DEMO123");
  await tools();
  await click("Payment receipt");
  await page.getByText(/Record ₹.*issue receipt/).first().click();
  const receipts = (await trail()).docs.filter((d) => d.parentId === invoice && d.kind === "receipt");
  assert.equal(receipts.length, 1);
  await client(receipts[0].id);
  await label("Download a copy").waitFor();
  await go("/demo?sheet=money");
  const [download] = await Promise.all([page.waitForEvent("download"), click("Download CSV")]);
  assert.match(download.suggestedFilename(), /statement-.*\.csv/);
  await tools();
  const proposal = await publish("Proposal");
  await client(proposal);
  await click("Continue to sign");
  await page.getByRole("checkbox").first().check();
  await page.getByLabel("Slide to sign").first().press("Enter");
  await page.waitForFunction((id) => JSON.parse(localStorage.getItem("verdant-pipeline:v1:account:demo"))
    .docs.some((d) => d.id === id && d.stage === "signed"), proposal);
  const pack = (await trail()).docs.filter((d) => d.parentId === proposal);
  assert.deepEqual(pack.map((d) => d.kind).sort(), ["contract", "invoice"]);
  assert(pack.every((d) => d.stage === "draft"));
  if (!mobile) {
    await go("/demo");
    const dock = page.locator(".quick-dock");
    const button = (scope, name) => scope.getByRole("button", { name, exact: true });
    await button(dock, "To-do").click();
    await page.getByLabel("New task").fill("QA reminder");
    await button(dock, "Add task").click();
    await button(dock.locator("li").filter({hasText:"QA reminder"}), "Mark done").click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await button(dock, "To-do").click();
    await button(dock.locator("li").filter({hasText:"QA reminder"}), "Mark not done").waitFor();
    await button(dock, "To-do").click();
    await button(dock, "Calculator").click();
    for (const digit of ["2", "×", "5", "=", "⌫"]) await button(dock, digit).click();
    await dock.getByText("₹1", { exact: true }).waitFor();
    await button(dock, "Add GST").click();
    await dock.getByText("Before GST", { exact: true }).first().waitFor();
    console.log("Tasks and calculator passed");
    await button(dock, "Meetings").click();
    await button(dock, "Schedule").click();
    await dock.getByText("Asha Foods", {exact:true}).first().click();
    await dock.getByPlaceholder("Catch-up").fill("QA Discovery");
    await dock.locator('input[type=time]').fill("15:45");
    await dock.getByText("Phone call", {exact:true}).first().click();
    await button(dock, "Book meeting").click();
    await dock.getByText("QA Discovery", {exact:true}).first().waitFor();
    await button(dock, "Request payment").click();
    await page.locator("#quick-pay").getByText("Rush delivery", {exact:true}).click();
    await page.getByPlaceholder("15000",{exact:true}).fill("2000");
    await page.locator('button[form="quick-pay"]').click();
    assert((await trail()).docs.some((d) => d.title === "Rush delivery" && d.stage === "sent"));
    console.log("Meeting and quick payment request passed");

    await go("/demo?sheet=leads");
    await click("Add lead");
    await page.getByPlaceholder("Ravi Menon").fill("QA Contact");
    await page.getByPlaceholder("50000", { exact: true }).fill("80000");
    await click("Add to pipeline");
    await click("Mark contacted");
    await click("Draft the proposal with Lee");
    await label("Publish to portal").waitFor();
    const lead = (await trail()).leads.find((l) => l.name === "QA Contact");
    assert((await trail()).docs.some((d) => d.leadId === lead.id && d.stage === "draft"));
    console.log("Lead to proposal passed");

    await go("/demo?sheet=clients");
    await click("Add a new client");
    const modal = page.getByRole("dialog").last();
    const next = () => button(modal, "Next").click();
    for (const [field, value] of [["Asha Rao","QA Client"], ["asha@ashafoods.in","qa@example.org"], ["Asha Foods","QA Company"]]) {
      await modal.getByPlaceholder(field,{exact:true}).fill(value);
      await next();
    }
    await next();
    await next();
    await button(modal, "Skip").click();
    await button(modal, "Save client").click();
    await label("QA Company").waitFor();
    await go("/demo?sheet=projects");
    await click("New project");
    await modal.getByText("QA Company",{ exact:true }).click();
    await next();
    await modal.getByPlaceholder("e.g. Online store").fill("QA Project");
    await modal.locator("input[type=date]").last().fill("2030-12-01");
    await next();
    const item = modal.getByPlaceholder("Add a deliverable");
    await item.fill("Home page");
    await item.press("Enter");
    for (let i=0; i<4; i++) await next();
    await button(modal, "Create project").click();
    await page.getByRole("dialog",{name:"QA Project",exact:true}).waitFor();
    await page.reload({ waitUntil: "domcontentloaded" });
    await label("QA Project").waitFor();
    console.log("Client to project passed");
  }
  await page.context().close();
  console.log(mobile ? "Mobile" : "Desktop", "payment, receipt, statement and proposal passed");
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
