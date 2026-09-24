import twilio from 'twilio';

// Initialize Twilio client
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_PHONE_NUMBER;

if (!accountSid || !authToken || !fromNumber) {
  console.warn('Twilio credentials not configured. SMS functionality will be disabled.');
}

const client = accountSid && authToken ? twilio(accountSid, authToken) : null;

/**
 * Send SMS using Twilio
 */
export async function sendSMS(to: string, message: string): Promise<boolean> {
  if (!client || !fromNumber) {
    console.error('Twilio client not initialized. Check environment variables.');
    return false;
  }

  try {
    const result = await client.messages.create({
      body: message,
      from: fromNumber,
      to: to,
    });

    console.log(`SMS sent successfully. SID: ${result.sid}`);
    return true;
  } catch (error) {
    console.error('Failed to send SMS:', error);
    return false;
  }
}

/**
 * Send OTP via SMS
 */
export async function sendOTP(phoneNumber: string, otp: string): Promise<boolean> {
  const message = `Your MTG Cube Rec verification code is: ${otp}. This code will expire in 10 minutes.`;
  return sendSMS(phoneNumber, message);
}

/**
 * Send notification via SMS
 */
export async function sendNotification(
  phoneNumber: string,
  notification: string
): Promise<boolean> {
  return sendSMS(phoneNumber, notification);
}

/**
 * Validate phone number format
 */
export function validatePhoneNumber(phoneNumber: string): boolean {
  // E.164 format: +[country code][number]
  const phoneRegex = /^\+[1-9]\d{1,14}$/;
  return phoneRegex.test(phoneNumber);
}

/**
 * Format phone number to E.164
 */
export function formatPhoneNumber(phoneNumber: string): string {
  // Remove all non-digit characters
  const digits = phoneNumber.replace(/\D/g, '');

  // If it starts with 1 and has 11 digits (US/Canada), add +
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`;
  }

  // If it has 10 digits (US/Canada without country code), add +1
  if (digits.length === 10) {
    return `+1${digits}`;
  }

  // If it already starts with +, return as is
  if (phoneNumber.startsWith('+')) {
    return phoneNumber;
  }

  // Otherwise, assume it needs a + prefix
  return `+${digits}`;
}

/**
 * Check Twilio account balance (optional utility)
 */
export async function checkBalance(): Promise<number | null> {
  if (!client) {
    return null;
  }

  try {
    const account = await client.api.accounts(accountSid!).fetch();
    return parseFloat(account.balance);
  } catch (error) {
    console.error('Failed to check Twilio balance:', error);
    return null;
  }
}

/**
 * Get SMS delivery status
 */
export async function getSMSStatus(messageSid: string): Promise<string | null> {
  if (!client) {
    return null;
  }

  try {
    const message = await client.messages(messageSid).fetch();
    return message.status;
  } catch (error) {
    console.error('Failed to get SMS status:', error);
    return null;
  }
}
