import { test as setup } from "@playwright/test";

const ACCOUNTS = [
  { name: "customer", email: "customer@test.com", password: "Test1234!", file: "tests/.auth/customer.json" },
  { name: "admin", email: "admin@test.com", password: "Test1234!", file: "tests/.auth/admin.json" },
  { name: "warehouse", email: "warehouse@test.com", password: "Test1234!", file: "tests/.auth/warehouse.json" },
];

for (const account of ACCOUNTS) {
  setup(`authenticate as ${account.name}`, async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("이메일").fill(account.email);
    await page.getByLabel("비밀번호").fill(account.password);
    await page.getByRole("button", { name: "로그인" }).click();

    // Wait for redirect after login
    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 });

    await page.context().storageState({ path: account.file });
  });
}
