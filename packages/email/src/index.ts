import nodemailer, { type SendMailOptions, type Transporter } from "nodemailer";
export { escapeHtml } from "./html";

export interface EmailService {
  configured: boolean;
  verify(): Promise<void>;
  send(options: SendMailOptions): Promise<void>;
}

export function createEmailService(options: {
  server?: string;
  defaultFrom?: string;
  transport?: Transporter;
} = {}): EmailService {
  const server = options.server;
  let transport = options.transport;
  return {
    configured: Boolean(server || transport),
    async verify() {
      if (!transport) {
        if (!server) throw new Error("SMTP is not configured.");
        transport = nodemailer.createTransport(server);
      }
      if (typeof transport.verify === "function") await transport.verify();
    },
    async send(message) {
      if (!transport) {
        if (!server) throw new Error("SMTP is not configured.");
        transport = nodemailer.createTransport(server);
      }
      await transport.sendMail({
        ...(options.defaultFrom ? { from: options.defaultFrom } : {}),
        ...message,
      });
    },
  };
}
