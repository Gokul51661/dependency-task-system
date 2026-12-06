import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';
import CreateTaskPage from './pages/CreateTaskPage';
import CreatorDashboard from './pages/CreatorDashboard';
import ExecutorDashboard from './pages/ExecutorDashboard';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import TaskDetailsPage from './pages/TaskDetailsPage';
import {
  getHomePathForRole,
  ProtectedRoute,
  PublicOnlyRoute,
} from './routes/ProtectedRoute';

const RootRedirect = () => {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={getHomePathForRole(user.role)} replace />;
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['CREATOR']} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/creator/dashboard" element={<CreatorDashboard />} />
              <Route path="/creator/create" element={<CreateTaskPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['EXECUTOR']} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/executor/dashboard" element={<ExecutorDashboard />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['CREATOR', 'EXECUTOR']} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/tasks/:id" element={<TaskDetailsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
