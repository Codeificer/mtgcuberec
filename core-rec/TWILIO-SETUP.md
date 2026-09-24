# Twilio SMS Setup Guide

This guide will help you set up Twilio for SMS functionality in the MTG Cube Recommendation Platform.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Twilio Account Setup](#twilio-account-setup)
- [Configuration](#configuration)
- [Testing](#testing)
- [Usage](#usage)
- [Troubleshooting](#troubleshooting)
- [Best Practices](#best-practices)

## Prerequisites

- Twilio account (free trial or paid)
- Phone number for testing
- Credit card (for paid account or trial verification)

## Twilio Account Setup

### 1. Create Twilio Account

1. Go to [Twilio.com](https://www.twilio.com/try-twilio)
2. Sign up for a free account
3. Verify your email address
4. Verify your phone number

### 2. Get Your Credentials

After signing up, you'll need three pieces of information:

1. **Account SID**: Found on your Twilio Console Dashboard
2. **Auth Token**: Found on your Twilio Console Dashboard (click "Show" to reveal)
3. **Phone Number**: Purchase or use trial number

### 3. Get a Phone Number

**For Trial Account:**
- Twilio provides a trial phone number automatically
- Can only send to verified numbers
- Messages include trial disclaimer

**For Paid Account:**
1. Go to Phone Numbers → Buy a Number
2. Select your country
3. Choose capabilities (SMS required)
4. Purchase number ($1-2/month typically)

### 4. Verify Test Numbers (Trial Only)

If using a trial account:

1. Go to Phone Numbers → Verified Caller IDs
2. Click "+" to add a number
3. Enter the phone number to verify
4. Enter the verification code sent to that number

## Configuration

### 1. Install Dependencies

The Twilio package is already included in `package.json`:

```bash
npm install
```

### 2. Set Environment Variables

Add these to your `.env` file:

```bash
# Twilio Configuration
TWILIO_ACCOUNT_SID="your_account_sid_here"
TWILIO_AUTH_TOKEN="your_auth_token_here"
TWILIO_PHONE_NUMBER="+1234567890"
```

**Example:**
```bash
TWILIO_ACCOUNT_SID="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
TWILIO_AUTH_TOKEN="your_32_character_auth_token"
TWILIO_PHONE_NUMBER="+15551234567"
```

### 3. Phone Number Format

Phone numbers must be in E.164 format:
- Start with `+`
- Include country code
- No spaces, dashes, or parentheses

**Examples:**
- US: `+15551234567`
- UK: `+447911123456`
- Canada: `+14165551234`

## Testing

### 1. Test SMS Sending

Create a test file `test-sms.ts`:

```typescript
import { sendSMS, sendOTP } from './lib/sms/twilio';

async function testSMS() {
  // Test basic SMS
  const result1 = await sendSMS('+15551234567', 'Test message from MTG Cube Rec');
  console.log('Basic SMS sent:', result1);

  // Test OTP
  const result2 = await sendOTP('+15551234567', '123456');
  console.log('OTP sent:', result2);
}

testSMS();
```

Run the test:
```bash
npx tsx test-sms.ts
```

### 2. Verify in Twilio Console

1. Go to Monitor → Logs → Messaging
2. Check for your sent messages
3. Verify delivery status

## Usage

### Send OTP for Authentication

```typescript
import { sendOTP } from '@/lib/sms/twilio';

// In your authentication flow
const otp = generateOTP(); // Your OTP generation logic
const success = await sendOTP(phoneNumber, otp);

if (success) {
  console.log('OTP sent successfully');
} else {
  console.error('Failed to send OTP');
}
```

### Send Custom SMS

```typescript
import { sendSMS } from '@/lib/sms/twilio';

const message = 'Your cube draft is starting in 5 minutes!';
await sendSMS('+15551234567', message);
```

### Validate Phone Numbers

```typescript
import { validatePhoneNumber, formatPhoneNumber } from '@/lib/sms/twilio';

// Validate format
const isValid = validatePhoneNumber('+15551234567'); // true

// Format phone number
const formatted = formatPhoneNumber('5551234567'); // +15551234567
const formatted2 = formatPhoneNumber('15551234567'); // +15551234567
```

### Check Account Balance

```typescript
import { checkBalance } from '@/lib/sms/twilio';

const balance = await checkBalance();
console.log(`Account balance: $${balance}`);
```

## Integration with NextAuth

The Twilio SMS is already integrated with the authentication system. When users sign in with phone:

1. User enters phone number
2. System generates OTP
3. OTP sent via Twilio
4. User enters OTP to verify
5. Session created

## Troubleshooting

### Common Issues

**Issue**: "Unable to create record: The 'To' number is not a valid phone number"
**Solution**: Ensure phone number is in E.164 format (+country code + number)

**Issue**: "Permission to send an SMS has not been enabled"
**Solution**: 
- For trial: Verify the recipient number in Twilio Console
- For paid: Check your account status and messaging service

**Issue**: "Authenticate"
**Solution**: Verify TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are correct

**Issue**: "The number is unverified. Trial accounts cannot send messages to unverified numbers"
**Solution**: 
- Add recipient to Verified Caller IDs in Twilio Console
- Or upgrade to paid account

**Issue**: Messages not being delivered
**Solution**:
- Check Twilio Console logs
- Verify recipient number is active
- Check for carrier filtering
- Ensure sufficient account balance

### Debug Mode

Enable detailed logging:

```typescript
// In lib/sms/twilio.ts, add console.logs
console.log('Sending SMS to:', to);
console.log('Message:', message);
console.log('From number:', fromNumber);
```

### Test in Development

For development without sending real SMS:

```typescript
// Create a mock SMS service
if (process.env.NODE_ENV === 'development') {
  console.log('DEV MODE: Would send SMS to', phoneNumber);
  console.log('Message:', message);
  return true;
}
```

## Best Practices

### 1. Rate Limiting

Implement rate limiting to prevent abuse:

```typescript
import { cache } from '@/lib/redis';

async function canSendSMS(phoneNumber: string): Promise<boolean> {
  const key = `sms:ratelimit:${phoneNumber}`;
  const count = await cache.get<number>(key) || 0;
  
  if (count >= 5) {
    return false; // Max 5 SMS per hour
  }
  
  await cache.set(key, count + 1, 3600); // 1 hour TTL
  return true;
}
```

### 2. Error Handling

Always handle errors gracefully:

```typescript
try {
  await sendOTP(phoneNumber, otp);
} catch (error) {
  console.error('SMS error:', error);
  // Fallback to email or show error to user
}
```

### 3. Message Templates

Use consistent message templates:

```typescript
const templates = {
  otp: (code: string) => 
    `Your MTG Cube Rec verification code is: ${code}. Valid for 10 minutes.`,
  
  draftReminder: (cubeName: string, time: string) =>
    `Draft for "${cubeName}" starts at ${time}. Join now!`,
  
  welcome: (name: string) =>
    `Welcome to MTG Cube Rec, ${name}! Start building your cube today.`,
};
```

### 4. Cost Management

Monitor and control costs:

- Set up billing alerts in Twilio Console
- Implement daily/monthly SMS limits
- Use email as primary, SMS as backup
- Cache OTPs to avoid resending

### 5. Compliance

Follow SMS regulations:

- Include opt-out instructions
- Don't send marketing without consent
- Respect do-not-call lists
- Include sender identification

**Example compliant message:**
```
Your MTG Cube Rec code: 123456. Reply STOP to opt out.
```

## Pricing

### Trial Account
- Free $15 credit
- Can only send to verified numbers
- Messages include trial disclaimer

### Paid Account
- ~$0.0075 per SMS (US)
- ~$1-2/month per phone number
- No trial disclaimer
- Can send to any number

### Cost Estimation

For 1000 users:
- 2 SMS per user (signup + occasional notifications)
- 2000 SMS × $0.0075 = $15/month
- Plus phone number: $1/month
- **Total: ~$16/month**

## Monitoring

### Twilio Console

Monitor in real-time:
1. Go to Monitor → Logs → Messaging
2. View delivery status
3. Check error rates
4. Monitor costs

### Application Logging

Log SMS events:

```typescript
await sendSMS(phoneNumber, message);
console.log({
  event: 'sms_sent',
  to: phoneNumber,
  timestamp: new Date().toISOString(),
});
```

### Alerts

Set up alerts for:
- Failed deliveries
- High costs
- Rate limit hits
- Low balance

## Advanced Features

### Message Status Callbacks

Get delivery confirmations:

```typescript
// In Twilio Console, set Status Callback URL
// POST /api/webhooks/twilio/status

export async function POST(req: Request) {
  const data = await req.formData();
  const messageSid = data.get('MessageSid');
  const status = data.get('MessageStatus');
  
  console.log(`Message ${messageSid} status: ${status}`);
  
  return new Response('OK');
}
```

### Messaging Services

For high volume:
1. Create Messaging Service in Twilio
2. Add multiple phone numbers
3. Automatic load balancing

### Short Codes

For high-volume, branded SMS:
- Dedicated short number (e.g., 12345)
- Higher throughput
- Better deliverability
- More expensive (~$1000/month)

## Support

- **Twilio Docs**: https://www.twilio.com/docs/sms
- **Support**: https://support.twilio.com
- **Status**: https://status.twilio.com
- **Community**: https://www.twilio.com/community

---

**Last Updated**: 2024
**Twilio SDK Version**: 4.20.0