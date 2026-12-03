import { test, expect } from "@playwright/test";
test("visitor completes migration, snapshot, modification, recovery and performance workflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto("/");
  await page.getByRole("button", { name: "Try Live Demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Workspace overview" }),
  ).toBeVisible({ timeout: 120000 });
  await page
    .getByRole("button", { name: "Migration studio", exact: true })
    .click();
  const download = await page.request.get("/api/samples/customer");
  const content = await download.text();
  await page.getByLabel("Upload migration file").setInputFiles({
    name: "customers.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(content),
  });
  await page.getByRole("button", { name: "Preview & map columns" }).click();
  await expect(
    page.getByRole("heading", { name: "Map your columns" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Validate records" }).click();
  await expect(
    page.getByRole("heading", { name: "Validation complete" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Import 3 valid records" }).click();
  await expect(
    page.getByRole("heading", { name: "Migration committed" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Snapshots & recovery", exact: true })
    .click();
  await page.getByLabel("Snapshot name").fill("Browser recovery point");
  await page
    .getByRole("button", { name: "Create snapshot", exact: true })
    .click();
  await expect(
    page.getByText("Browser recovery point", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Datasets", exact: true }).click();
  await page.getByRole("textbox", { name: "Search records" }).fill("DEMO-C101");
  await expect(page.getByText("Elena Park", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit record" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Altered in browser");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByText("Altered in browser", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Snapshots & recovery", exact: true })
    .click();
  await page.getByRole("button", { name: "Verify & preview" }).first().click();
  await expect(page.getByText("SHA-256 checksum verified")).toBeVisible();
  await page.getByRole("button", { name: "Confirm restore" }).click();
  await page.getByRole("button", { name: "Job activity", exact: true }).click();
  await expect(
    page
      .locator("tr")
      .filter({ hasText: "Dataset recovery" })
      .getByText("completed", { exact: true }),
  ).toBeVisible({ timeout: 60000 });
  await page.getByRole("button", { name: "Datasets", exact: true }).click();
  await page.getByRole("textbox", { name: "Search records" }).fill("DEMO-C101");
  await expect(page.getByText("Elena Park", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Performance lab", exact: true })
    .click();
  await page.getByRole("button", { name: "Run comparison" }).click();
  await expect(
    page.getByRole("heading", { name: "Execution evidence" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Aggregation evidence" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(
    page.locator(".metric-card").nth(1).getByText("55,503", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".metric-card").nth(2).getByText("1", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: ".demo/dashboard-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", { name: "Workspace overview" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: ".demo/dashboard-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Data quality", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Data quality", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Integrity checks across 55,503 stored business records."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({
    path: ".demo/quality-mobile-dark.png",
    fullPage: true,
  });
});

test("auditor can inspect the workspace but cannot perform write operations", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Explore as").selectOption("auditor");
  await page.getByRole("button", { name: "Try Live Demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Workspace overview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create snapshot", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Datasets", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit record" })).toHaveCount(
    0,
  );
  const response = await page.request.post("/api/backups", {
    data: { name: "Forbidden" },
  });
  expect(response.status()).toBe(403);
  await page.getByRole("button", { name: "Audit trail", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Audit trail", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("button", { name: "Try Live Demo" }),
  ).toBeVisible();
});
