import { z } from 'zod';
import { createTRPCRouter, adminProcedure } from '@/server/trpc';
import {
  listContacts,
  upsertContact,
  deleteContact,
  subscribeContact,
  unsubscribeContact,
  trackEvent,
  sendEmail,
  plunkHealthy,
} from '@/lib/plunk';

export const emailRouter = createTRPCRouter({
  /** Health check — is Plunk reachable? */
  health: adminProcedure.query(async () => {
    const ok = await plunkHealthy();
    return { ok, url: process.env.PLUNK_API_URL ?? 'http://localhost:8081' };
  }),

  /** List all contacts. */
  listContacts: adminProcedure.query(async () => {
    return listContacts();
  }),

  /** Add or update a contact by email. */
  upsertContact: adminProcedure
    .input(z.object({ email: z.string().email(), data: z.record(z.unknown()).optional() }))
    .mutation(async ({ input }) => {
      return upsertContact(input.email, input.data);
    }),

  /** Subscribe a contact. */
  subscribeContact: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => subscribeContact(input.id)),

  /** Unsubscribe a contact. */
  unsubscribeContact: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => unsubscribeContact(input.id)),

  /** Delete a contact. */
  deleteContact: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => deleteContact(input.id)),

  /** Fire a named Plunk event for a contact. */
  trackEvent: adminProcedure
    .input(z.object({
      event: z.string().min(1),
      email: z.string().email(),
      data: z.record(z.unknown()).optional(),
    }))
    .mutation(async ({ input }) => trackEvent(input.event, input.email, input.data)),

  /** Send a one-off transactional email. */
  sendEmail: adminProcedure
    .input(z.object({
      to: z.string().email(),
      subject: z.string().min(1),
      body: z.string().min(1),
    }))
    .mutation(async ({ input }) => sendEmail(input)),
});
