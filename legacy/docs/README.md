# Saudi Citizen AI Support - Next.js 16

An AI-powered platform for Saudi citizens to submit complaints and suggestions, built with Next.js 16 App Router.

## Features

- ✅ AI-powered complaint analysis (OpenAI)
- ✅ Multi-language support (Arabic & English)
- ✅ Admin dashboard with tasks & reports
- ✅ PostgreSQL database (Neon)
- ✅ Phone number validation
- ✅ Automatic task creation
- ✅ Call status management
- ✅ Complaint lifecycle from receipt to closure
- ✅ Citizen tracking with a protected tracking code
- ✅ SLA deadlines and a complete status timeline
- ✅ Similar-complaint detection across the database
- ✅ Root-cause insights and operational recommendations

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Database:** PostgreSQL (Neon)
- **AI:** OpenAI
- **Styling:** Tailwind CSS
- **Charts:** Recharts
- **Language:** TypeScript

## Getting Started

### Prerequisites

- Node.js 18+ installed
- PostgreSQL database (Neon account)
- OpenAI API key

### Installation

1. Clone the repository
```bash
git clone <your-repo-url>
cd saudi-citizen-ai-support
```

2. Install dependencies
```bash
npm install
```

3. Set up environment variables

Create `.env.local`:
```env
# OpenAI (Server-side)
OPENAI_API_KEY=your-key
OPENAI_MODEL=gpt-4.1-mini

# Database (Server-side)
DATABASE_URL=your-neon-postgres-url
# Or use POSTGRES_URL if your Vercel/Neon integration provides that instead.
```

4. Run development server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Production Build

```bash
npm run build
npm start
```

## API Routes

- `POST /api/calls` - Create new call
- `GET /api/calls` - Get all calls
- `PATCH /api/calls/[id]/status` - Update call status
- `DELETE /api/calls/[id]` - Delete call
- `PATCH /api/calls/[id]` - Update complaint lifecycle status
- `GET /api/track/[trackingCode]?phoneLast4=1234` - Citizen-safe tracking
- `GET /api/insights` - Repeated-problem clusters and recommendations
- `GET /api/tasks` - Get all tasks
- `PATCH /api/tasks/[id]` - Update task
- `DELETE /api/tasks/[id]` - Delete task

## Project Structure

```
├── app/
│   ├── api/             # API routes
│   ├── layout.tsx       # Root layout
│   ├── page.tsx         # Main page
│   └── globals.css      # Global styles
├── components/          # React components
├── lib/                 # Database & utilities
├── services/            # API & AI services
└── types.ts             # TypeScript types
```

## Deployment

### Deploy to Vercel

1. Push code to GitHub
2. Import repository in Vercel
3. Add environment variables
4. Deploy!

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

## Complaint lifecycle

`received → analyzed → assigned → in_progress → resolved → closed`

Every status change is recorded in the complaint timeline and creates an in-app citizen notification. New complaints receive a `TBK-*` tracking code and an urgency-based SLA automatically.

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
