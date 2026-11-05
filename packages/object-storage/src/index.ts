import { readFile } from "node:fs/promises";
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export interface ObjectStorageConfig {
  bucket?: string;
  endpoint?: string;
  publicUrl?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
}

export function objectStorageConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): ObjectStorageConfig {
  return {
    bucket: env.R2_BUCKET ?? env.S3_BUCKET,
    endpoint: env.R2_ENDPOINT ?? env.S3_ENDPOINT,
    publicUrl: (env.R2_PUBLIC_URL ?? env.S3_PUBLIC_URL ?? "").replace(
      /\/$/,
      "",
    ),
    accessKeyId: env.R2_ACCESS_KEY_ID ?? env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY ?? env.S3_SECRET_ACCESS_KEY,
  };
}

export function createObjectStorage(
  config: ObjectStorageConfig = objectStorageConfigFromEnv(),
  injectedClient?: Pick<S3Client, "send">,
) {
  let client = injectedClient;
  const configured = Boolean(config.bucket && config.publicUrl);
  function getClient(): Pick<S3Client, "send"> {
    if (!client) {
      client = new S3Client({
        region: "auto",
        ...(config.endpoint ? { endpoint: config.endpoint } : {}),
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.accessKeyId ?? "",
          secretAccessKey: config.secretAccessKey ?? "",
        },
      });
    }
    return client;
  }
  return {
    configured,
    publicUrl(key: string): string {
      return `${config.publicUrl ?? ""}/${key.replace(/^\/+/, "")}`;
    },
    async exists(key: string): Promise<boolean> {
      if (!configured) return false;
      try {
        await getClient().send(
          new HeadObjectCommand({ Bucket: config.bucket, Key: key }),
        );
        return true;
      } catch {
        return false;
      }
    },
    async upload(
      key: string,
      body: Uint8Array,
      contentType: string,
    ): Promise<string> {
      if (!configured)
        throw new Error(
          "Object storage is not configured. Set R2_BUCKET and R2_PUBLIC_URL env vars.",
        );
      await getClient().send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
      );
      return this.publicUrl(key);
    },
    async uploadFile(
      key: string,
      filePath: string,
      contentType: string,
    ): Promise<string> {
      return this.upload(key, await readFile(filePath), contentType);
    },
    async delete(key: string): Promise<void> {
      if (!configured) return;
      await getClient().send(
        new DeleteObjectCommand({ Bucket: config.bucket, Key: key }),
      );
    },
  };
}

export type ObjectStorage = ReturnType<typeof createObjectStorage>;
