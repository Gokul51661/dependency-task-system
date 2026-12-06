# Backend API Documentation – FSD-42

Base URL: `http://localhost:5000/api`

All protected endpoints require the header:
```http
Authorization: Bearer <jwt_token>
```

---

## 1. Health Check

### `GET /api/health`
- **Auth**: Public
- **Response (`200`)**:
```json
{
  "success": true,
  "status": "ok",
  "db": "connected",
  "timestamp": "2026-12-05T16:15:00.000Z"
}
```

---

## 2. Authentication APIs

### `POST /api/auth/register`
- **Auth**: Public
- **Body**:
```json
{
  "name": "Alice Creator",
  "email": "alice@example.com",
  "password": "password123",
  "role": "CREATOR"
}
```
- **Roles**: `CREATOR` | `EXECUTOR`
- **Responses**: `201 Created` (returns `user` + `token`), `400 Bad Request`, `409 Conflict` (duplicate email).

### `POST /api/auth/login`
- **Auth**: Public
- **Body**:
```json
{
  "email": "alice@example.com",
  "password": "password123"
}
```
- **Responses**: `200 OK` (returns `user` + `token`), `401 Unauthorized`.

### `GET /api/auth/me`
- **Auth**: JWT Required
- **Responses**: `200 OK` (returns authoritative `user` from MongoDB), `401 Unauthorized`.

---

## 3. Task APIs

### `POST /api/tasks`
- **Auth**: JWT Required (`CREATOR` only)
- **Body**:
```json
{
  "title": "Prepare Documentation",
  "description": "Write API docs",
  "dependency": "<optional_task_object_id>",
  "assignedTo": "<optional_executor_object_id>"
}
```
- **Validation**: Rejects missing title (`400`), non-existent dependency (`404`), cross-user dependency (`403`), self/circular dependency (`400`).
- **Response (`201`)**: Returns created `task` with dynamically computed `effectiveStatus`, `isBlocked`, `isEligible`, and `statusMessage`.

### `GET /api/tasks/created`
- **Auth**: JWT Required (`CREATOR` only)
- **Response (`200`)**: Returns all tasks created by the authenticated `CREATOR`, populated with `dependency` and dynamic status fields.

### `PATCH /api/tasks/:id/dependency`
- **Auth**: JWT Required (`CREATOR` only, task owner)
- **Body**: `{ "dependency": "<task_object_id_or_null>" }`
- **Validation**: Prevents self-dependency (`400`), circular dependency (`400`), and unauthorized dependency references (`403`).

### `GET /api/tasks/available`
- **Auth**: JWT Required (`EXECUTOR` only)
- **Response (`200`)**: Returns tasks unassigned or assigned to the authenticated `EXECUTOR`, with dynamic `effectiveStatus` (`PENDING` | `BLOCKED` | `IN_PROGRESS` | `COMPLETED`), `isBlocked`, `isEligible`, and `dependencyStatus`.

### `GET /api/tasks/:id`
- **Auth**: JWT Required (`CREATOR` owner or authorized `EXECUTOR`)
- **Response (`200`)**: Detailed task object with populated `dependency`, `createdBy`, and `assignedTo`.

### `GET /api/tasks/:id/dependency-status`
- **Auth**: JWT Required (`EXECUTOR` only)
- **Response (`200`)**: Dynamically retrieves the task and its dependency from MongoDB and returns `dependencyStatus`, `effectiveStatus`, `isBlocked`, and `isEligible`.

### `POST /api/tasks/:id/execute`
- **Auth**: JWT Required (`EXECUTOR` only)
- **Validation**:
  - Verifies `EXECUTOR` role and assignment authorization (`403`).
  - Rejects if already `COMPLETED` (`400`).
  - Fetches `dependency` from MongoDB; if `dependency.status !== 'COMPLETED'`, rejects with `403`:
    ```json
    {
      "success": false,
      "message": "Cannot execute this task. Complete the dependent task first."
    }
    ```
  - Uses atomic `findOneAndUpdate` to prevent concurrent duplicate execution.
- **Response (`200`)**: Returns updated `task` (`status: "COMPLETED"`, `completedAt`) and `dependencyStatus`.
