# Setup Instructions

## Backend Setup

1. Install dependencies:
```bash
npm install
```

2. Create/update `.env` file with:
```
DATABASE_URL=your-existing-postgresql-connection-string
PORT=3001
CORS_ORIGIN=http://localhost:3005
```

3. Start the backend server:
```bash
npm run dev:server
```

The server will automatically initialize the database schema on first run.

## Frontend Setup

1. Update `.env` or `.env.local` with:
```
VITE_API_URL=http://localhost:3001/api
```

2. Start the frontend:
```bash
npm run dev
```

## Database Schema

The database schema is automatically created when the server starts. It includes:
- `calls` table for storing citizen complaints/calls
- `tasks` table for managing tasks per authority
- ENUM types for authorities, categories, urgency levels, and call status

## API Endpoints

### Calls
- `POST /api/calls` - Create new call
- `GET /api/calls` - Get all calls
- `PATCH /api/calls/:id/status` - Update call status
- `DELETE /api/calls/:id` - Delete call

### Tasks
- `GET /api/tasks` - Get all tasks
- `GET /api/tasks/:id` - Get single task
- `PATCH /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task

## Features Implemented

1. ✅ Express backend with PostgreSQL/Neon database
2. ✅ Database schema with proper constraints and indexes
3. ✅ API endpoints for calls and tasks
4. ✅ Frontend integration with API
5. ✅ Mic button placeholder in ClientView
6. ✅ Tasks and Reports tabs in AdminView
7. ✅ Mark as Done and Delete functionality for calls
8. ✅ Form fields for full name, address, and phone number
9. ✅ Phone number validation (Saudi format: +9665XXXXXXXX)
10. ✅ Auto-creation of tasks when calls are submitted
