# Seed Cities Script

This script randomly assigns cities to existing calls in the database.

## Prerequisites

1. **Install tsx** (if not already installed):
   ```bash
   npm install --save-dev tsx
   ```

2. **Add city column to database** (run this SQL in Supabase SQL Editor first):
   ```sql
   ALTER TABLE calls ADD COLUMN IF NOT EXISTS city VARCHAR(255);
   CREATE INDEX IF NOT EXISTS idx_calls_city ON calls(city);
   ```

3. **Set environment variables** in `.env.local` or `.env`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=your-key-here
   ```

## Usage

**From project root** (not from scripts directory):
```bash
npm run seed:cities
```

Or directly:
```bash
npx tsx scripts/seed-cities.ts
```

## What it does

- Fetches all existing calls from the database
- Randomly assigns cities from Eastern Province cities:
  - الدمام, الخبر, الظهران, النعيرية, حفر الباطن, الاحساء, الجبيل, الخفجي, القطيف
- Updates `district` field with format: `"City - District"`
- Updates `city` field with just the city name
- Updates `neighborhood` field with random neighborhood
- Shows progress and final distribution

## Notes

- If `city` column doesn't exist, it will still update `district` and `neighborhood`
- Run the SQL script first to add the `city` column for best results
