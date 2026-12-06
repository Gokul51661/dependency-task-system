# Dependency-Based Task Execution System (FSD-42)

A full-stack **Dependency-Based Task Execution System** built with React, Vite, Tailwind CSS, Node.js, Express, MongoDB, and Mongoose. The system enforces task prerequisite rules strictly on the backend so that an **EXECUTOR** can never execute a task until its dependent task has been **COMPLETED** in MongoDB.

---

## Live Deployment URLs

- **Live Frontend URL**: `<PENDING_VERCEL_DEPLOYMENT_URL>`
- **Live Backend URL**: `<PENDING_RENDER_DEPLOYMENT_URL>`

---

## Project Overview & Objectives

In multi-step workflows, tasks often depend on the completion of earlier tasks. Relying on client-side UI checks alone can be bypassed via direct API calls. This application solves that by:

1. Persisting all users, tasks, dependency references (`ObjectId`), and execution statuses in **MongoDB**.
2. Computing `BLOCKED` status **dynamically** on the server from the actual dependency document in MongoDB (never stored as a hardcoded status).
3. Strictly enforcing dependency completion, role-based authorization (`CREATOR` vs. `EXECUTOR`), assignment ownership, and atomic execution in the backend before any task can transition to `COMPLETED`.

---

## User Roles & Permissions

| Role | Capabilities |
|---|---|
| **CREATOR** | Register/login, view Creator Dashboard, create tasks with optional dependencies and optional executor assignment, update task dependencies (`PATCH`), view created tasks and dependency statuses. Cannot execute tasks. |
| **EXECUTOR** | Register/login, view Executor Dashboard, inspect available/assigned tasks and dynamic dependency statuses, execute eligible tasks (`POST /api/tasks/:id/execute`). Cannot create tasks or modify dependencies. |

---

## Technology Stack

- **Frontend**: React.js 18, Vite 6, JavaScript, Tailwind CSS v3, React Router v6, Axios
- **Backend**: Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`
- **Database**: MongoDB / MongoDB Atlas
- **Testing**: Jest, Supertest, `mongodb-memory-server`

---

## Architecture & Folder Structure

```text
dependency-task-system/
├── backend/
│   ├── config/
│   │   ├── db.js                  # MongoDB connection
│   │   └── env.js                 # Environment variable loading & validation
│   ├── controllers/
│   │   ├── authController.js      # register, login, getMe
│   │   └── taskController.js      # task CRUD, dependency status, execute
│   ├── middleware/
│   │   ├── authMiddleware.js      # JWT verification + MongoDB user lookup
│   │   ├── roleMiddleware.js      # CREATOR / EXECUTOR authorization
│   │   ├── validateObjectId.js    # MongoDB ObjectId validation
│   │   └── errorMiddleware.js     # 404 & centralized error handler
│   ├── models/
│   │   ├── User.js                # User schema + bcrypt pre-save hook
│   │   └── Task.js                # Task schema + dependency ObjectId ref
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── taskRoutes.js
│   ├── services/
│   │   ├── authService.js         # Auth business logic & JWT signing
│   │   └── taskService.js         # Cycle detection, dynamic status, execution guard
│   ├── tests/
│   │   ├── setup.js               # Isolated in-memory MongoDB test setup
│   │   ├── auth.test.js           # Authentication & JWT tests
│   │   └── taskDependency.test.js # Dependency chain, RBAC, & concurrency tests
│   ├── utils/
│   │   └── AppError.js
│   ├── API_DOCS.md
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/                   # axiosClient.js, authApi.js, taskApi.js
│   │   ├── components/            # AlertBanner, Loader, StatCard, StatusBadge, TaskCard
│   │   ├── context/               # AuthContext.jsx
│   │   ├── layouts/               # DashboardLayout.jsx
│   │   ├── pages/                 # Login, Register, CreatorDashboard, CreateTask, ExecutorDashboard, TaskDetails
│   │   ├── routes/                # ProtectedRoute.jsx
│   │   ├── utils/                 # taskHelpers.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── vercel.json                # SPA rewrite rules for Vercel
│   ├── package.json
│   └── .env.example
├── .gitignore
└── README.md
```

---

## Database Schema

### `User` Collection
- `name`: `String` (required)
- `email`: `String` (required, unique, lowercase)
- `password`: `String` (required, hashed with `bcryptjs`, `select: false`)
- `role`: `String` (`CREATOR` | `EXECUTOR`)
- `createdAt`, `updatedAt`: `Date`

### `Task` Collection
- `title`: `String` (required)
- `description`: `String` (optional)
- `dependency`: `ObjectId` ref `Task` (nullable)
- `status`: `String` (`PENDING` | `IN_PROGRESS` | `COMPLETED`, default `PENDING`)
- `createdBy`: `ObjectId` ref `User` (required)
- `assignedTo`: `ObjectId` ref `User` (nullable)
- `completedAt`: `Date` (nullable)
- `createdAt`, `updatedAt`: `Date`

---

## How Dependency Execution Works

1. **Task Creation & Updates**: Creators can link a task to an existing task they own. `assertNoCircularDependency` rejects self-dependencies (`400`), cycles (`A -> B -> C -> A`, `400`), and unauthorized cross-user dependencies (`403`).
2. **Dynamic `BLOCKED` Computation**: `BLOCKED` is never persisted in MongoDB. On every read, `formatTask` checks the populated `dependency` document: if `task.status !== 'COMPLETED'` and `dependency.status !== 'COMPLETED'`, the API returns `effectiveStatus: 'BLOCKED'`, `isBlocked: true`, `isEligible: false`.
3. **Strict Execution Enforcement (`POST /api/tasks/:id/execute`)**:
   - Verifies JWT and `EXECUTOR` role from MongoDB.
   - Verifies assignment authorization (`assignedTo` is `null` or matches `req.user._id`).
   - Rejects already completed tasks (`400`).
   - Fetches the dependency directly from MongoDB; if `dependency.status !== 'COMPLETED'`, rejects with **HTTP `403`**:
     ```json
     {
       "success": false,
       "message": "Cannot execute this task. Complete the dependent task first."
     }
     ```
   - Uses an atomic `Task.findOneAndUpdate({ _id: taskId, status: { $ne: 'COMPLETED' } }, ...)` to prevent concurrent race-condition double execution.

---

## API Endpoint Summary

Full request/response examples are documented in [backend/API_DOCS.md](backend/API_DOCS.md).

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server & MongoDB health check |
| `POST` | `/api/auth/register` | Public | Register user (`CREATOR` or `EXECUTOR`) |
| `POST` | `/api/auth/login` | Public | Login and receive JWT |
| `GET` | `/api/auth/me` | JWT | Get authenticated user from DB |
| `POST` | `/api/tasks` | `CREATOR` | Create task with optional dependency & assignee |
| `GET` | `/api/tasks/created` | `CREATOR` | List creator's tasks with dynamic statuses |
| `PATCH` | `/api/tasks/:id/dependency` | `CREATOR` | Update task dependency (cycle/self-dep guarded) |
| `GET` | `/api/tasks/available` | `EXECUTOR` | List unassigned & assigned tasks for executor |
| `GET` | `/api/tasks/:id` | `CREATOR` / `EXECUTOR` | Get task details (ownership/assignment checked) |
| `GET` | `/api/tasks/:id/dependency-status` | `EXECUTOR` | Dynamically fetch task & dependency status |
| `POST` | `/api/tasks/:id/execute` | `EXECUTOR` | Execute eligible task (`403` if dependency incomplete) |

---

## Environment Variable Configuration

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/dependency_task_system?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_strong_random_secret_key
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

---

## Local Installation & Running

### 1. Backend
```bash
cd backend
npm install
npm run dev
```
The API server runs at `http://localhost:5000`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
The React app runs at `http://localhost:5173`.

---

## Testing Instructions & Verified Results

### Automated Backend Tests (Jest + Supertest + `mongodb-memory-server`)
```bash
cd backend
npm test
```
Verified test results:
- **Test Suites**: `2 passed, 2 total` (`tests/auth.test.js`, `tests/taskDependency.test.js`)
- **Tests**: `12 passed, 12 total`
- Covers registration, bcrypt hashing, duplicate email rejection, login, `/api/auth/me`, invalid/missing JWT, RBAC (`CREATOR` vs. `EXECUTOR`), independent execution, `Task A -> Task B -> Task C` dependency enforcement, concurrent race-condition execution, unauthorized task access/linking, self-dependency, and circular dependency rejection.

### Frontend Production Build
```bash
cd frontend
npm run build
```
Verified result: `vite build` completed with 0 errors (`108` modules bundled to `dist/`).

---

## Deployment Instructions

### 1. MongoDB Atlas
1. Create a free M0 cluster in MongoDB Atlas.
2. Create a database user with read/write permissions.
3. Configure Network Access (allow Render's outbound IPs or `0.0.0.0/0` if required).
4. Copy the `mongodb+srv://...` connection string for `MONGO_URI`.

### 2. Backend on Render
1. Create a new **Web Service** on Render pointing to this repository.
2. Set **Root Directory** to `backend`.
3. **Build Command**: `npm install`
4. **Start Command**: `npm start`
5. Add Environment Variables:
   - `NODE_ENV=production`
   - `MONGO_URI=<your-mongodb-atlas-uri>`
   - `JWT_SECRET=<strong-random-secret>`
   - `JWT_EXPIRES_IN=7d`
   - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
   - *(Render injects `PORT` automatically)*
6. Verify deployment by visiting `https://<your-render-service>.onrender.com/api/health`.

### 3. Frontend on Vercel
1. Import the repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. **Framework Preset**: `Vite` (`Build Command`: `npm run build`, `Output Directory`: `dist`).
4. Add Environment Variable:
   - `VITE_API_URL=https://<your-render-service>.onrender.com/api`
5. Deploy. `frontend/vercel.json` handles SPA client-side routing rewrites.
6. Update `CLIENT_URL` on Render if your Vercel production domain differs from the initial value.
