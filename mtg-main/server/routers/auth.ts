import { z } from 'zod';
import { createTRPCRouter, publicProcedure } from '../trpc';
import { sendSMSOTP, sendEmailOTP } from '../auth';
import { TRPCError } from '@trpc/server';

/**
 * Authentication router for handling OTP sending
 */
export const authRouter = createTRPCRouter({
  /**
   * Send OTP via SMS
   */
  sendSMSOTP: publicProcedure
    .input(
      z.object({
        phone: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format'),
      })
    )
    .mutation(async ({ input, ctx }) => {
      console.log('=== sendSMSOTP mutation called ===');
      console.log('Raw input:', input);
      console.log('Input type:', typeof input);
      console.log('Input keys:', input ? Object.keys(input) : 'null/undefined');
      console.log('Context:', ctx);

      const result = await sendSMSOTP(input.phone);

      if (!result.success) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: result.error || 'Failed to send OTP',
        });
      }

      return { success: true, message: 'OTP sent successfully' };
    }),

  /**
   * Send OTP via Email
   */
  sendEmailOTP: publicProcedure
    .input(
      z.object({
        email: z.string().email('Invalid email address'),
      })
    )
    .mutation(async ({ input }) => {
      const result = await sendEmailOTP(input.email);

      if (!result.success) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: result.error || 'Failed to send OTP',
        });
      }

      return { success: true, message: 'OTP sent successfully' };
    }),

  /**
   * Verify phone number format
   */
  validatePhone: publicProcedure
    .input(
      z.object({
        phone: z.string(),
      })
    )
    .query(({ input }) => {
      const phoneRegex = /^\+?[1-9]\d{1,14}$/;
      const isValid = phoneRegex.test(input.phone);

      return {
        valid: isValid,
        formatted: isValid ? input.phone : null,
      };
    }),

  /**
   * Verify email format
   */
  validateEmail: publicProcedure
    .input(
      z.object({
        email: z.string(),
      })
    )
    .query(({ input }) => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const isValid = emailRegex.test(input.email);

      return {
        valid: isValid,
        formatted: isValid ? input.email.toLowerCase() : null,
      };
    }),
});
