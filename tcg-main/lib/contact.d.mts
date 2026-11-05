export type ContactTopic = {
  value: string;
  label: string;
};

export type ValidContactPayload = {
  name: string;
  email: string;
  topic: string;
  message: string;
};

export type ContactValidationResult =
  | { ok: false; error: string }
  | { ok: true; spam: true; data?: never }
  | { ok: true; spam: false; data: ValidContactPayload };

export const contactTopics: ContactTopic[];
export function validateContactPayload(value: unknown): ContactValidationResult;
export function topicLabel(value: string): string;
export function escapeHtml(value: string): string;
