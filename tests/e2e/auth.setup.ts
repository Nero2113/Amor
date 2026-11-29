import { test as setup } from "@playwright/test";
import { signIn } from "./support/sign-in";

export const MEMBER_STATE = "tests/.auth/member.json";

// Signs one test member in through the real screens; app tests reuse the saved session.
setup("sign in a test member", async ({ page }) => {
  await signIn(page);
  await page.context().storageState({ path: MEMBER_STATE });
});
