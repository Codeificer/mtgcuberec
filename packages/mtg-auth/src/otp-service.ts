import {
  otpSendRequestSchema,
  otpVerifyRequestSchema,
  type OtpChannel,
  type OtpSendRequest,
  type OtpVerifyRequest,
} from "./contracts";

export interface OtpStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: string, ttlSeconds: number): Promise<unknown>;
  delete(key: string): Promise<unknown>;
}

export interface OtpDelivery {
  channel: OtpChannel;
  identifier: string;
  code: string;
}

export interface OtpServiceDependencies {
  store: OtpStore;
  deliver(message: OtpDelivery): Promise<void>;
  generateCode?: () => string;
  ttlSeconds?: number;
}

export function otpKey(identifier: string): string {
  return `otp:${identifier}`;
}

export function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function createOtpService({
  store,
  deliver,
  generateCode = generateOtpCode,
  ttlSeconds = 600,
}: OtpServiceDependencies) {
  return {
    async send(input: OtpSendRequest): Promise<void> {
      const request = otpSendRequestSchema.parse(input);
      const code = generateCode();
      const key = otpKey(request.identifier);

      await store.set(key, code, ttlSeconds);
      try {
        await deliver({ ...request, code });
      } catch (error) {
        await store.delete(key).catch(() => undefined);
        throw error;
      }
    },

    async verify(input: OtpVerifyRequest): Promise<boolean> {
      const request = otpVerifyRequestSchema.parse(input);
      const key = otpKey(request.identifier);
      const storedCode = await store.get(key);

      if (String(storedCode ?? "") !== request.code) return false;

      await store.delete(key);
      return true;
    },
  };
}
