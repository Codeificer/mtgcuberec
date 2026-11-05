import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("notification controls are registry-driven, admin-only, and audited", async () => {
  const page = await readFile(
    new URL("../src/app/(protected)/notifications/page.tsx", import.meta.url),
    "utf8",
  );
  const actions = await readFile(
    new URL("../src/app/actions.ts", import.meta.url),
    "utf8",
  );
  const shell = await readFile(
    new URL("../src/components/admin-shell.tsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /NOTIFICATION_TRIGGERS\.map/);
  assert.match(page, /await requireAdmin\("\/notifications"\)/);
  assert.match(page, /Daily digest/);
  assert.match(actions, /notificationPolicyFromForm/);
  assert.match(actions, /notification-policy\.update/);
  assert.match(actions, /assertTrustedMutationRequest\(\)/);
  assert.match(shell, /href: "\/notifications"/);
});
