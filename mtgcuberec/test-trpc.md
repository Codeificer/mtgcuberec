# Testing tRPC Setup

## Quick Test

1. Open browser console (F12)
2. Go to http://localhost:3000/auth/signin
3. Select "SMS" method
4. Enter phone: +12345678901
5. Click "Send Code"

## Expected Console Output

```
Sending SMS OTP to: +12345678901
```

## If you see the log but still get the error:

The issue is with how the data is being sent to the server. The mutation is being called but the input isn't reaching the server properly.

## Debugging Steps

1. Check Network tab in browser dev tools
2. Look for request to `/api/trpc/auth.sendSMSOTP`
3. Check the request payload - it should contain `{"0":{"json":{"phone":"+12345678901"}}}`

## If payload is empty or malformed:

This indicates a client-side serialization issue with tRPC + superjson.

