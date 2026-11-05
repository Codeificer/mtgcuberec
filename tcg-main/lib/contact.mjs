export const contactTopics = [
  { value: "product-feedback", label: "Product feedback" },
  { value: "game-request", label: "Game request" },
  { value: "partnership", label: "Partnership" },
  { value: "support", label: "Account or technical support" },
  { value: "other", label: "Something else" },
];

const topicValues = new Set(contactTopics.map((topic) => topic.value));
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function validateContactPayload(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "Enter your contact details and message." };
  }

  const name = text(value.name);
  const email = text(value.email).toLowerCase();
  const topic = text(value.topic);
  const message = text(value.message);
  const website = text(value.website);

  if (website) return { ok: true, spam: true };
  if (name.length < 2 || name.length > 100) {
    return { ok: false, error: "Enter a name between 2 and 100 characters." };
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (!topicValues.has(topic)) {
    return { ok: false, error: "Choose what your message is about." };
  }
  if (message.length < 10 || message.length > 5000) {
    return { ok: false, error: "Enter a message between 10 and 5,000 characters." };
  }

  return {
    ok: true,
    spam: false,
    data: {
      name: name.replace(/[\r\n]+/g, " "),
      email,
      topic,
      message,
    },
  };
}

export function topicLabel(value) {
  return contactTopics.find((topic) => topic.value === value)?.label ?? "Contact";
}

// This browser-safe subpath does not pull the Node-only SMTP transport into
// the contact form's client bundle.
export { escapeHtml } from "@repo/email/html";
