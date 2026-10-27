# API Endpoints Documentation

Base URL: `http://localhost:3000/api` (or your deployed URL)

---

## 📞 CALLS ENDPOINTS

### 1. Get All Calls
**Description:** Fetch all calls with optional filters (authority, category, status)

```bash
# Get all calls
curl http://localhost:3000/api/calls

# Filter by authority
curl "http://localhost:3000/api/calls?authority=Municipalities"

# Filter by category
curl "http://localhost:3000/api/calls?category=SERVICES"

# Filter by status
curl "http://localhost:3000/api/calls?status=pending"

# Multiple filters
curl "http://localhost:3000/api/calls?authority=Municipalities&status=pending&category=INFRASTRUCTURE"
```

**Response:** Array of call objects

---

### 2. Create New Call
**Description:** Create a new call (automatically creates a task)

```bash
curl -X POST http://localhost:3000/api/calls \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Ahmed Al-Saud",
    "district": "Al-Rawdah",
    "neighborhood": "Al-Nakheel",
    "phone_number": "+966512345678",
    "urgent_level": "Normal",
    "reason_of_call": "Street lights are not working in my neighborhood",
    "summary": "Citizen reports non-functional street lights",
    "transcript": "Street lights are not working in my neighborhood",
    "authority": "Municipalities",
    "category": "INFRASTRUCTURE"
  }'
```

**Required Fields:**
- `full_name` (string)
- `phone_number` (string, format: +9665XXXXXXXX)
- `urgent_level` (string: "Dangerous", "Normal", "High", "Low")
- `reason_of_call` (string)
- `summary` (string)
- `transcript` (string)
- `authority` (string: see Authority enum)
- `category` (string: "SERVICES", "INFRASTRUCTURE", "REGULATION", "DEVELOPMENT_SUGGESTIONS", "other")

**Optional Fields:**
- `district` (string)
- `neighborhood` (string)

**Response:** Created call object with ID

---

### 3. Update Call Status
**Description:** Mark a call as "pending" or "done"

```bash
# Mark call as done
curl -X PATCH http://localhost:3000/api/calls/1/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "done"
  }'

# Mark call as pending
curl -X PATCH http://localhost:3000/api/calls/1/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "pending"
  }'
```

**Response:** Updated call object

---

### 4. Delete Call
**Description:** Delete a call by ID (also deletes associated tasks)

```bash
curl -X DELETE http://localhost:3000/api/calls/1
```

**Response:** 
```json
{
  "message": "Call deleted successfully",
  "call": { ... }
}
```

---

## 📋 TASKS ENDPOINTS

### 5. Get All Tasks
**Description:** Fetch all tasks with optional filters (authority, status)

```bash
# Get all tasks
curl http://localhost:3000/api/tasks

# Filter by authority
curl "http://localhost:3000/api/tasks?authority=Municipalities"

# Filter by status
curl "http://localhost:3000/api/tasks?status=pending"

# Multiple filters
curl "http://localhost:3000/api/tasks?authority=Municipalities&status=completed"
```

**Response:** Array of task objects

---

### 6. Get Single Task
**Description:** Get a specific task by ID

```bash
curl http://localhost:3000/api/tasks/1
```

**Response:** Task object

---

### 7. Update Task
**Description:** Update task fields (status, priority, assigned_to, due_date, description, title)

```bash
# Update task status
curl -X PATCH http://localhost:3000/api/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{
    "status": "in_progress"
  }'

# Update multiple fields
curl -X PATCH http://localhost:3000/api/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{
    "status": "completed",
    "priority": "high",
    "assigned_to": "John Doe",
    "due_date": "2024-12-31T23:59:59Z",
    "description": "Updated description"
  }'
```

**Available Fields:**
- `status` (string: "pending", "in_progress", "completed", "cancelled")
- `priority` (string: "low", "medium", "high", "urgent")
- `assigned_to` (string)
- `due_date` (string, ISO format)
- `description` (string)
- `title` (string)

**Note:** If status is set to "completed", `completed_at` is automatically set.

**Response:** Updated task object

---

### 8. Delete Task
**Description:** Delete a task by ID

```bash
curl -X DELETE http://localhost:3000/api/tasks/1
```

**Response:**
```json
{
  "message": "Task deleted successfully",
  "task": { ... }
}
```

---

## 📝 ENUM VALUES

### Authority Types:
- `Government and Public Service Entities`
- `Municipalities`
- `Regional Municipal Authorities`
- `Community Engagement Platforms`
- `Water Utility`
- `Electricity Utility`
- `Other`

### Category Types:
- `SERVICES`
- `INFRASTRUCTURE`
- `REGULATION`
- `DEVELOPMENT_SUGGESTIONS`
- `other`

### Urgency Levels:
- `Dangerous`
- `Normal`
- `High`
- `Low`

### Call Status:
- `pending`
- `done`

### Task Status:
- `pending`
- `in_progress`
- `completed`
- `cancelled`

### Task Priority:
- `low`
- `medium`
- `high`
- `urgent`

---

## 🧪 TESTING EXAMPLES

### Complete Workflow:

```bash
# 1. Create a call
CALL_RESPONSE=$(curl -s -X POST http://localhost:3000/api/calls \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Test User",
    "district": "Test District",
    "neighborhood": "Test Neighborhood",
    "phone_number": "+966512345678",
    "urgent_level": "Normal",
    "reason_of_call": "Test complaint",
    "summary": "Test summary",
    "transcript": "Test transcript",
    "authority": "Municipalities",
    "category": "SERVICES"
  }')

# Extract call ID (requires jq)
CALL_ID=$(echo $CALL_RESPONSE | jq -r '.id')
echo "Created call ID: $CALL_ID"

# 2. Get all calls
curl http://localhost:3000/api/calls

# 3. Get all tasks (should have one auto-created)
curl http://localhost:3000/api/tasks

# 4. Update call status
curl -X PATCH http://localhost:3000/api/calls/$CALL_ID/status \
  -H "Content-Type: application/json" \
  -d '{"status": "done"}'

# 5. Update task
TASK_ID=$(curl -s http://localhost:3000/api/tasks | jq -r '.[0].id')
curl -X PATCH http://localhost:3000/api/tasks/$TASK_ID \
  -H "Content-Type: application/json" \
  -d '{"status": "completed", "priority": "high"}'

# 6. Delete call (also deletes associated task)
curl -X DELETE http://localhost:3000/api/calls/$CALL_ID
```

---

## ⚠️ ERROR RESPONSES

All endpoints return errors in this format:
```json
{
  "error": "Error message here"
}
```

Common HTTP Status Codes:
- `200` - Success
- `201` - Created
- `400` - Bad Request (missing/invalid fields)
- `404` - Not Found
- `500` - Server Error

---

## 🔍 QUICK REFERENCE

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/calls` | Get all calls |
| POST | `/api/calls` | Create call |
| PATCH | `/api/calls/[id]/status` | Update call status |
| DELETE | `/api/calls/[id]` | Delete call |
| GET | `/api/tasks` | Get all tasks |
| GET | `/api/tasks/[id]` | Get single task |
| PATCH | `/api/tasks/[id]` | Update task |
| DELETE | `/api/tasks/[id]` | Delete task |

