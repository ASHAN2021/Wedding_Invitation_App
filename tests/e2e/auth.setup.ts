import { expect, test as setup } from "@playwright/test";

import { ACCOUNTS, authFile, PASSWORD, type Role, signIn } from "./helpers";

// Sign in once per role and reuse the session in every test (keeps us under the login rate limit).
for (const role of Object.keys(ACCOUNTS) as Role[]) {
  setup(`sign in as ${role}`, async ({ page }) => {
    expect(PASSWORD, "SEED_ADMIN_PASSWORD must be set in .env.local").not.toBe("");
    await signIn(page, ACCOUNTS[role]);
    // Generous timeout: the first `next dev` compile of /admin can take a while.
    await expect(page).toHaveURL(/\/admin$/, { timeout: 90_000 });
    await page.context().storageState({ path: authFile(role) });
  });
}
