# Migration to Next.js 16 Complete

## What Changed

### Architecture
- **Before:** Separate React (Vite) frontend + Express backend (2 servers)
- **After:** Unified Next.js 16 App Router application (1 server)

### Key Changes

1. **Backend → API Routes**
   - Express routes → Next.js API routes in `app/api/`
   - All endpoints preserved with same functionality
   - Database logic moved to `lib/db.ts`

2. **Frontend → App Router**
   - Main app moved from `App.tsx` → `app/page.tsx`
   - All components kept as-is in `components/`
   - Added `'use client'` directive for client components

3. **Configuration**
   - Removed: `vite.config.ts`, Express dependencies
   - Added: `next.config.js`, `tailwind.config.ts`
   - Updated: `tsconfig.json` for Next.js

4. **Environment Variables**
    - Changed prefix: `VITE_*` → `NEXT_PUBLIC_*` for client-side variables
   - Server-side vars have no prefix

## How to Run

### Install Dependencies
```bash
npm install
```

### Set Environment Variables
Create `.env.local` with:
```
OPENAI_API_KEY=your-key
OPENAI_MODEL=gpt-4.1-mini
DATABASE_URL=your-database-url
```
`POSTGRES_URL` is also supported for Vercel/Neon deployments.

### Development
```bash
npm run dev
```
Opens on http://localhost:3000

### Production Build
```bash
npm run build
npm start
```

## API Endpoints

All API endpoints are at `/api/*`:
- `POST /api/calls` - Create call
- `GET /api/calls` - Get all calls
- `PATCH /api/calls/[id]/status` - Update call status
- `DELETE /api/calls/[id]` - Delete call
- `GET /api/tasks` - Get all tasks
- `GET /api/tasks/[id]` - Get single task
- `PATCH /api/tasks/[id]` - Update task
- `DELETE /api/tasks/[id]` - Delete task

## Deployment to Vercel

1. Push code to GitHub
2. Go to https://vercel.com
3. Import your repository
4. Add environment variables in Vercel dashboard
5. Deploy!

## Files Removed/Deprecated

- `vite.config.ts` (replaced by `next.config.js`)
- `index.html` (Next.js handles HTML)
- `index.tsx` (replaced by `app/page.tsx`)
- `server/` directory (replaced by `app/api/`)
- `App.tsx` (replaced by `app/page.tsx`)

## Files Kept/Migrated

- `components/` → Same location, added `'use client'`
- `services/` → Updated imports, kept functionality
- `types.ts` → Moved to root, updated imports
- Database schema → Identical, moved to `lib/db.ts`

## Benefits

✅ Single codebase (no separate frontend/backend)
✅ Serverless deployment ready
✅ Better performance (SSR, optimizations)
✅ Easier deployment (one-click Vercel)
✅ All features preserved
