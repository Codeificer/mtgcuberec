# Database Setup Guide

The application requires a PostgreSQL database. Here are several options to get started:

---

## Option 1: Docker (Recommended for Development)

### Quick Start with Docker Compose

1. **Create docker-compose.yml** in your project root:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: mtgcuberec-db
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: mtgcuberec
    ports:
      - '5432:5432'
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    container_name: mtgcuberec-redis
    restart: unless-stopped
    ports:
      - '6379:6379'
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

2. **Start the services:**

```bash
docker-compose up -d
```

3. **Update your .env file:**

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mtgcuberec"
REDIS_URL="redis://localhost:6379"
```

4. **Run migrations:**

```bash
npx prisma migrate dev
```

---

## Option 2: Local PostgreSQL Installation

### macOS (using Homebrew)

```bash
# Install PostgreSQL
brew install postgresql@16

# Start PostgreSQL service
brew services start postgresql@16

# Create database
createdb mtgcuberec

# Update .env
DATABASE_URL="postgresql://$(whoami)@localhost:5432/mtgcuberec"
```

### Ubuntu/Debian

```bash
# Install PostgreSQL
sudo apt update
sudo apt install postgresql postgresql-contrib

# Start PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Create database
sudo -u postgres createdb mtgcuberec
sudo -u postgres createuser $(whoami)

# Update .env
DATABASE_URL="postgresql://$(whoami)@localhost:5432/mtgcuberec"
```

### Windows

1. Download PostgreSQL from https://www.postgresql.org/download/windows/
2. Run the installer
3. Use pgAdmin or command line to create database:

```sql
CREATE DATABASE mtgcuberec;
```

4. Update .env:

```env
DATABASE_URL="postgresql://postgres:your_password@localhost:5432/mtgcuberec"
```

---

## Option 3: Cloud Database (Production-Ready)

### Neon (Recommended - Free Tier Available)

1. Go to https://neon.tech
2. Sign up and create a new project
3. Copy the connection string
4. Update .env:

```env
DATABASE_URL="postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require"
```

### Supabase (Free Tier Available)

1. Go to https://supabase.com
2. Create a new project
3. Go to Settings > Database
4. Copy the connection string (use "Connection pooling" for better performance)
5. Update .env:

```env
DATABASE_URL="postgresql://postgres.xxx:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres"
```

### Railway (Free Tier Available)

1. Go to https://railway.app
2. Create a new project
3. Add PostgreSQL service
4. Copy the connection string from Variables tab
5. Update .env

### Vercel Postgres (Integrated with Vercel)

1. Go to your Vercel project
2. Go to Storage tab
3. Create Postgres database
4. Copy connection string
5. Update .env

---

## Option 4: Upstash Redis (For Cache)

Since you're using Upstash Redis for caching:

1. Go to https://upstash.com
2. Create a Redis database
3. Copy the REST URL
4. Update .env:

```env
REDIS_URL="https://your-redis-url.upstash.io"
UPSTASH_REDIS_REST_URL="https://your-redis-url.upstash.io"
UPSTASH_REDIS_REST_TOKEN="your-token"
```

---

## Verify Database Connection

After setting up your database, verify the connection:

```bash
# Test connection
npx prisma db pull

# If successful, run migrations
npx prisma migrate dev

# Open Prisma Studio to view your database
npx prisma studio
```

---

## Common Issues

### Issue: "Can't reach database server"

**Solution:**

- Check if PostgreSQL is running: `pg_isready` (macOS/Linux)
- Verify port 5432 is not in use: `lsof -i :5432` (macOS/Linux)
- Check your DATABASE_URL in .env is correct
- For Docker: `docker ps` to see if container is running

### Issue: "SSL connection required"

**Solution:**
Add `?sslmode=require` to your DATABASE_URL for cloud databases:

```env
DATABASE_URL="postgresql://user:pass@host:5432/db?sslmode=require"
```

### Issue: "Authentication failed"

**Solution:**

- Verify username and password in DATABASE_URL
- For local PostgreSQL, you may need to update pg_hba.conf
- Try using `postgres` as username with your set password

---

## Recommended Setup for This Project

**For Development:**

```bash
# Use Docker Compose (easiest)
docker-compose up -d
```

**For Production:**

- Use Neon, Supabase, or Vercel Postgres
- Use Upstash Redis for caching
- Enable connection pooling
- Set up automated backups

---

## Next Steps After Database Setup

1. **Run migrations:**

   ```bash
   npx prisma migrate dev
   ```

2. **Generate Prisma Client:**

   ```bash
   npx prisma generate
   ```

3. **Seed database (optional):**

   ```bash
   npm run db:seed
   ```

4. **Start development server:**
   ```bash
   npm run dev
   ```

---

## Environment Variables Checklist

Make sure your .env file has:

```env
# Database
DATABASE_URL="postgresql://..."

# Redis (Upstash)
REDIS_URL="https://..."
UPSTASH_REDIS_REST_URL="https://..."
UPSTASH_REDIS_REST_TOKEN="..."

# NextAuth
NEXTAUTH_URL="http://localhost:3001"
NEXTAUTH_SECRET="generate-with: openssl rand -base64 32"

# Email (for OTP)
EMAIL_SERVER="smtp://..."
EMAIL_FROM="noreply@example.com"

# SMS (optional, for OTP)
TWILIO_ACCOUNT_SID="..."
TWILIO_AUTH_TOKEN="..."
TWILIO_PHONE_NUMBER="..."
```

---

## Quick Docker Setup (Copy-Paste Ready)

Create `docker-compose.yml`:

```yaml
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: mtgcuberec
    ports:
      - '5432:5432'
    volumes:
      - postgres_data:/var/lib/postgresql/data
  redis:
    image: redis:7-alpine
    ports:
      - '6379:6379'
volumes:
  postgres_data:
```

Then run:

```bash
docker-compose up -d
npx prisma migrate dev
npm run dev
```

Done! 🎉
