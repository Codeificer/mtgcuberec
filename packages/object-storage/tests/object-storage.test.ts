import assert from "node:assert/strict";
import test from "node:test";
import { createObjectStorage, objectStorageConfigFromEnv } from "../src/index";

test("reads R2 config with S3-compatible fallbacks", () => {
  assert.deepEqual(
    objectStorageConfigFromEnv({
      R2_BUCKET: "cards",
      R2_PUBLIC_URL: "https://cdn.test/",
    }),
    {
      bucket: "cards",
      endpoint: undefined,
      publicUrl: "https://cdn.test",
      accessKeyId: undefined,
      secretAccessKey: undefined,
    },
  );
});

test("uploads through an injected S3 client and returns a public URL", async () => {
  const commands: string[] = [];
  const storage = createObjectStorage(
    {
      bucket: "cards",
      publicUrl: "https://cdn.test",
      accessKeyId: "a",
      secretAccessKey: "b",
    },
    {
      send: async (command: { constructor: { name: string } }) => {
        commands.push(command.constructor.name);
        return {} as never;
      },
    } as never,
  );
  assert.equal(
    await storage.upload("cards/one.jpg", new Uint8Array([1]), "image/jpeg"),
    "https://cdn.test/cards/one.jpg",
  );
  await storage.delete("cards/one.jpg");
  assert.deepEqual(commands, ["PutObjectCommand", "DeleteObjectCommand"]);
});
