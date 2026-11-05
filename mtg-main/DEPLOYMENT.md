# Deployment Guide

This guide covers deploying the MTG Cube Recommendation Platform to production.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Deployment Options](#deployment-options)
- [Vercel Deployment](#vercel-deployment)
- [Docker Deployment](#docker-deployment)
- [Database Setup](#database-setup)
- [Post-Deployment](#post-deployment)
- [Monitoring](#monitoring)
- [Troubleshooting](#troubleshooting)

## Prerequisites

Before deploying, ensure you have:

- [ ] Node.js 18+ installed
- [ ] PostgreSQL database (production)
- [ ] Redis instance (production)
- [ ] Scryfall API access
- [ ] Email service (for OTP)
- [ ] SMS service (optional, for phone OTP)
- [ ] Domain name (optional)

## Environment Setup

### Required Environment Variables

Create a `.env.production` file with the following variables:

```bash
# Database
DATABASE_URL="postgresql://user:password@host:5432/dbname?schema=public"

# Redis
REDIS_URL="redis://user:password@host:6379"

# NextAuth
NEXTAUTH_URL="https://yourdomain.com"
NEXTAUTH_SECRET="generate-with-openssl-rand-base64-32"

# Email Service (e.g., SendGrid, AWS SES)
EMAIL_SERVER_HOST="smtp.sendgrid.net"
EMAIL_SERVER_PORT="587"
EMAIL_SERVER_USER="apikey"
EMAIL_SERVER_PASSWORD="your-sendgrid-api-key"
EMAIL_FROM="noreply@yourdomain.com"

# SMS Service (optional, e.g., Twilio)
TWILIO_ACCOUNT_SID="your-account-sid"
TWILIO_AUTH_TOKEN="your-auth-token"
TWILIO_PHONE_NUMBER="+1234567890"

# Application
NODE_ENV="production"
NEXT_PUBLIC_APP_URL="https://yourdomain.com"

# Analytics (optional)
NEXT_PUBLIC_GA_ID="G-XXXXXXXXXX"
```

### Generate Secrets

```bash
# Generate NEXTAUTH_SECRET
openssl rand -base64 32

# Generate database password
openssl rand -base64 24
```

## Deployment Options

### Option 1: Vercel (Recommended)

Vercel provides the easiest deployment for Next.js applications.

**Pros:**

- Zero configuration
- Automatic HTTPS
- Global CDN
- Serverless functions
- Preview deployments

**Cons:**

- Serverless limitations
- Cold starts
- Cost at scale

### Option 2: Docker + Cloud Provider

Deploy using Docker to AWS, GCP, Azure, or DigitalOcean.

**Pros:**

- Full control
- Predictable costs
- No cold starts
- Custom infrastructure

**Cons:**

- More setup required
- Manual scaling
- Infrastructure management

### Option 3: Self-Hosted

Deploy to your own servers.

**Pros:**

- Complete control
- No vendor lock-in
- Custom configuration

**Cons:**

- Requires DevOps expertise
- Manual updates
- Security responsibility

## Vercel Deployment

### 1. Install Vercel CLI

```bash
npm install -g vercel
```

### 2. Login to Vercel

```bash
vercel login
```

### 3. Configure Project

```bash
# Initialize Vercel project
vercel

# Follow prompts:
# - Set up and deploy? Yes
# - Which scope? Your account
# - Link to existing project? No
# - Project name? mtgcuberec
# - Directory? ./
# - Override settings? No
```

### 4. Set Environment Variables

```bash
# Set production environment variables
vercel env add DATABASE_URL production
vercel env add REDIS_URL production
vercel env add NEXTAUTH_SECRET production
vercel env add NEXTAUTH_URL production
# ... add all other variables
```

Or use the Vercel dashboard:

1. Go to Project Settings
2. Navigate to Environment Variables
3. Add all required variables

### 5. Deploy

```bash
# Deploy to production
vercel --prod

# Or push to main branch (if connected to Git)
git push origin main
```

### 6. Configure Custom Domain

1. Go to Project Settings > Domains
2. Add your domain
3. Configure DNS records as instructed
4. Wait for SSL certificate provisioning

## Docker Deployment

### 1. Create Dockerfile

```dockerfile
# Dockerfile
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma Client
RUN npx prisma generate

# Build application
RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3001

ENV PORT 3001
ENV HOSTNAME "0.0.0.0"

CMD ["node", "server.js"]
```

### 2. Create docker-compose.yml for Production

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - '3001:3001'
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - REDIS_URL=${REDIS_URL}
      - NEXTAUTH_SECRET=${NEXTAUTH_SECRET}
      - NEXTAUTH_URL=${NEXTAUTH_URL}
    depends_on:
      - postgres
      - redis
    restart: unless-stopped

  postgres:
    image: postgres:15-alpine
    environment:
      - POSTGRES_USER=${POSTGRES_USER}
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - POSTGRES_DB=${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - app
    restart: unless-stopped

volumes:
  postgres_data:
  redis_data:
```

### 3. Build and Deploy

```bash
# Build image
docker build -t mtgcuberec:latest .

# Run with docker-compose
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop services
docker-compose down
```

## Database Setup

### 1. Run Migrations

```bash
# Production database migration
npx prisma migrate deploy

# Generate Prisma Client
npx prisma generate
```

### 2. Seed Database (Optional)

```bash
# Run seed script
npx prisma db seed
```

### 3. Database Backups

Set up automated backups:

```bash
# PostgreSQL backup script
#!/bin/bash
BACKUP_DIR="/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
pg_dump $DATABASE_URL > "$BACKUP_DIR/backup_$TIMESTAMP.sql"

# Keep only last 7 days
find $BACKUP_DIR -name "backup_*.sql" -mtime +7 -delete
```

Add to crontab:

```bash
# Daily backup at 2 AM
0 2 * * * /path/to/backup-script.sh
```

## Post-Deployment

### 1. Verify Deployment

```bash
# Check application health
curl https://yourdomain.com/api/health

# Check database connection
curl https://yourdomain.com/api/health/db

# Check Redis connection
curl https://yourdomain.com/api/health/redis
```

### 2. Configure DNS

Point your domain to the deployment:

```
A     @     your-server-ip
CNAME www   yourdomain.com
```

### 3. Set Up SSL

For Vercel: Automatic

For Docker/Self-hosted:

```bash
# Using Let's Encrypt with Certbot
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

### 4. Configure CDN (Optional)

Use Cloudflare for:

- DDoS protection
- CDN caching
- SSL/TLS
- Analytics

## Monitoring

### Application Monitoring

```bash
# Install monitoring tools
npm install @sentry/nextjs
```

Configure Sentry:

```javascript
// sentry.client.config.js
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0,
});
```

### Performance Monitoring

- **Vercel Analytics**: Built-in for Vercel deployments
- **Google Analytics**: Add GA4 tracking
- **Custom Metrics**: Use Prometheus + Grafana

### Error Tracking

- **Sentry**: Application errors
- **LogRocket**: Session replay
- **Datadog**: Infrastructure monitoring

### Uptime Monitoring

- **UptimeRobot**: Free uptime monitoring
- **Pingdom**: Advanced monitoring
- **StatusPage**: Public status page

## Troubleshooting

### Common Issues

**Issue**: Database connection timeout
**Solution**: Check DATABASE_URL and firewall rules

**Issue**: Redis connection failed
**Solution**: Verify REDIS_URL and network access

**Issue**: Build fails on Vercel
**Solution**: Check build logs, ensure all dependencies are in package.json

**Issue**: 500 errors in production
**Solution**: Check application logs, verify environment variables

**Issue**: Slow performance
**Solution**: Enable caching, optimize database queries, use CDN

### Debug Mode

Enable debug logging:

```bash
# Set in environment variables
DEBUG=* npm start
```

### Rollback

Vercel:

```bash
# Rollback to previous deployment
vercel rollback
```

Docker:

```bash
# Rollback to previous image
docker-compose down
docker-compose up -d mtgcuberec:previous-tag
```

## Security Checklist

- [ ] HTTPS enabled
- [ ] Environment variables secured
- [ ] Database credentials rotated
- [ ] CORS configured properly
- [ ] Rate limiting enabled
- [ ] Input validation active
- [ ] SQL injection prevention
- [ ] XSS protection enabled
- [ ] CSRF tokens implemented
- [ ] Security headers configured
- [ ] Dependencies updated
- [ ] Secrets not in code
- [ ] Backups automated
- [ ] Monitoring active
- [ ] Logs reviewed regularly

## Performance Optimization

### 1. Enable Caching

```typescript
// next.config.js
module.exports = {
  async headers() {
    return [
      {
        source: '/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
};
```

### 2. Image Optimization

Use Next.js Image component:

```tsx
import Image from 'next/image';

<Image src="/card-image.jpg" alt="Card" width={300} height={420} priority />;
```

### 3. Database Optimization

- Add indexes to frequently queried columns
- Use connection pooling
- Implement query caching
- Optimize N+1 queries

### 4. Redis Caching

Cache expensive operations:

```typescript
const cached = await redis.get(key);
if (cached) return JSON.parse(cached);

const data = await expensiveOperation();
await redis.setex(key, 3600, JSON.stringify(data));
return data;
```

## Scaling

### Horizontal Scaling

- Use load balancer (Nginx, AWS ALB)
- Deploy multiple app instances
- Share session state via Redis
- Use managed database (RDS, Cloud SQL)

### Vertical Scaling

- Increase server resources
- Optimize application code
- Use database read replicas
- Implement caching layers

## Cost Optimization

### Vercel

- Use Edge Functions for static content
- Optimize image sizes
- Implement ISR for dynamic pages
- Monitor bandwidth usage

### Self-Hosted

- Use spot instances
- Implement auto-scaling
- Optimize database queries
- Use CDN for static assets

## Support

For deployment issues:

- Check documentation
- Review logs
- Contact support
- Open GitHub issue

---

**Last Updated**: 2024
**Version**: 1.0.0
