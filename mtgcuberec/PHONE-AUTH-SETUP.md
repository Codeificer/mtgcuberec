# Phone Authentication Setup Guide

This guide explains how phone number authentication works in the MTG Cube Recommendation Platform.

## Overview

The application supports two authentication methods:
1. **Email OTP** - Using NextAuth's built-in email provider
2. **Phone SMS OTP** - Custom implementation using Twilio and NextAuth credentials provider

## Architecture

### Components

1. **NextAuth Configuration** (`server/auth.ts`)
   - Email provider for email-based authentication
   - Custom credentials provider (`sms-otp`) for phone authentication
   - Session management with JWT strategy

2. **Auth Router** (`server/routers/auth.ts`)
   - `sendSMSOTP` - Sends OTP via Twilio SMS
   - `sendEmailOTP` - Sends OTP via email (future implementation)
   - `validatePhone` - Validates phone number format
   - `validateEmail` - Validates email format

3. **Twilio Integration** (`lib/sms/twilio.ts`)
   - Complete SMS sending functionality
   - OTP generation and delivery
   - Phone number validation and formatting

4. **Redis Cache** (`lib/redis.ts`)
   - Stores OTPs with 10-minute expiration
   - Supports both local (in-memory) and production (Upstash) environments

## Authentication Flow

### Phone Authentication (SMS OTP)

```
User enters phone number
    ↓
Frontend calls trpc.auth.sendSMSOTP
    ↓
Backend generates 6-digit OTP
    ↓
OTP stored in Redis (10 min expiry)
    ↓
Twilio sends SMS with OTP
    ↓
User enters OTP on verify page
    ↓
Frontend calls signIn('sms-otp', { phone, otp })
    ↓
NextAuth credentials provider validates OTP
    ↓
User found/created in database
    ↓
Session created with JWT
    ↓
User redirected to /cubes
```

### Email Authentication

```
User enters email
    ↓
Frontend calls signIn('email', { email })
    ↓
NextAuth email provider sends magic link
    ↓
User clicks link in email
    ↓
Session created
    ↓
User redirected to callback URL
```

## Setup Instructions

### 1. Environment Variables

Add to your `.env` file:

```bash
# Twilio Configuration (for SMS OTP)
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# Email Configuration (for Email OTP)
EMAIL_SERVER=smtp://user:pass@smtp.example.com:587
EMAIL_FROM=noreply@example.com

# Redis Configuration
REDIS_URL=redis://localhost:6379  # Local development
# UPSTASH_REDIS_REST_URL=https://...  # Production

# NextAuth
NEXTAUTH_SECRET=your-secret-key
NEXTAUTH_URL=http://localhost:3000
```

### 2. Twilio Setup

1. Create a Twilio account at https://www.twilio.com
2. Get your Account SID and Auth Token from the console
3. Purchase a phone number or use a trial number
4. Add credentials to `.env`

See `TWILIO-SETUP.md` for detailed instructions.

### 3. Redis Setup

**Local Development:**
```bash
# Redis runs in-memory automatically
# No additional setup needed
```

**Production:**
```bash
# Use Upstash Redis
# 1. Create account at https://upstash.com
# 2. Create Redis database
# 3. Copy REST URL to UPSTASH_REDIS_REST_URL
```

### 4. Database Migration

Ensure your Prisma schema includes phone fields:

```prisma
model User {
  id            String    @id @default(cuid())
  email         String?   @unique
  phone         String?   @unique
  emailVerified DateTime?
  phoneVerified DateTime?
  // ... other fields
}
```

Run migration:
```bash
npx prisma migrate dev
```

## Usage

### Sign In Page

Users can choose between email or SMS authentication:

```typescript
// Email
await signIn('email', { email: 'user@example.com' });

// SMS
await trpc.auth.sendSMSOTP.mutateAsync({ phone: '+1234567890' });
// Then verify with OTP
await signIn('sms-otp', { phone: '+1234567890', otp: '123456' });
```

### Verify Page

The verify page handles OTP verification for SMS:

```typescript
const result = await signIn('sms-otp', {
  phone: phoneNumber,
  otp: code,
  redirect: false,
});

if (result?.ok) {
  router.push('/cubes');
}
```

## Security Considerations

1. **OTP Expiration**: OTPs expire after 10 minutes
2. **One-Time Use**: OTPs are deleted after successful verification
3. **Rate Limiting**: Consider implementing rate limiting on OTP requests
4. **Phone Validation**: Phone numbers are validated before sending SMS
5. **Secure Storage**: OTPs stored in Redis, not in database
6. **HTTPS Only**: Always use HTTPS in production

## Testing

### Local Testing

1. Start the development server:
```bash
npm run dev
```

2. Navigate to `/auth/signin`
3. Choose SMS method
4. Enter phone number (use Twilio trial number for testing)
5. Check Twilio console for sent messages
6. Enter OTP on verify page

### Production Testing

1. Ensure all environment variables are set
2. Test with real phone numbers
3. Monitor Twilio usage and costs
4. Check Redis connection and OTP storage

## Troubleshooting

### "Invalid email address format" Error

This error occurs when trying to use the email provider with a phone number. Make sure you're using the correct authentication method:
- Use `signIn('email', { email })` for email
- Use `trpc.auth.sendSMSOTP` + `signIn('sms-otp', { phone, otp })` for SMS

### SMS Not Received

1. Check Twilio account status (trial vs paid)
2. Verify phone number format (include country code)
3. Check Twilio console for delivery status
4. Ensure TWILIO_PHONE_NUMBER is correct

### OTP Verification Fails

1. Check Redis connection
2. Verify OTP hasn't expired (10 minutes)
3. Ensure phone number matches exactly
4. Check for typos in OTP entry

### Redis Connection Issues

**Local:**
- In-memory cache is used automatically
- No Redis server needed

**Production:**
- Verify UPSTASH_REDIS_REST_URL is correct
- Check Upstash dashboard for connection status
- Ensure REST API is enabled

## API Reference

### tRPC Endpoints

#### `auth.sendSMSOTP`
Sends OTP via SMS to the provided phone number.

**Input:**
```typescript
{
  phone: string; // E.164 format: +1234567890
}
```

**Output:**
```typescript
{
  success: boolean;
  message: string;
}
```

#### `auth.validatePhone`
Validates phone number format.

**Input:**
```typescript
{
  phone: string;
}
```

**Output:**
```typescript
{
  valid: boolean;
  formatted: string | null;
}
```

### NextAuth Providers

#### `sms-otp` (Credentials Provider)
Custom provider for SMS OTP authentication.

**Credentials:**
```typescript
{
  phone: string;
  otp: string;
}
```

#### `email` (Email Provider)
Built-in NextAuth email provider for magic link authentication.

**Credentials:**
```typescript
{
  email: string;
}
```

## Future Enhancements

1. **Email OTP**: Implement custom email OTP (similar to SMS)
2. **Rate Limiting**: Add rate limiting to prevent abuse
3. **Multi-Factor Auth**: Support both email and phone for 2FA
4. **Social Auth**: Add OAuth providers (Google, GitHub, etc.)
5. **Biometric Auth**: Support WebAuthn for passwordless login
6. **Session Management**: Add device management and session revocation

## Related Documentation

- [Twilio Setup Guide](./TWILIO-SETUP.md)
- [Database Setup Guide](./DATABASE-SETUP.md)
- [Deployment Guide](./DEPLOYMENT.md)
- [NextAuth Documentation](https://next-auth.js.org/)
- [Twilio SMS API](https://www.twilio.com/docs/sms)

## Support

For issues or questions:
1. Check this documentation
2. Review error logs in browser console
3. Check Twilio console for SMS delivery status
4. Verify environment variables are set correctly
5. Ensure database migrations are up to date

---

Made with Bob