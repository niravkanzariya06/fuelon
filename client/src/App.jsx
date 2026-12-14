import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import LandingLoginPage from './pages/LandingLoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import NewResearchPage from './pages/NewResearchPage';
import ResearchProgressPage from './pages/ResearchProgressPage';
import ReportPage from './pages/ReportPage';
import HistoryPage from './pages/HistoryPage';
import BatchResearchPage from './pages/BatchResearchPage';
import WhatsAppPage from './pages/WhatsAppPage';
import SettingsPage from './pages/SettingsPage';

function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingLoginPage />} />
      <Route path="/login" element={<LandingLoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Authenticated SaaS Workspace */}
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/research/new" element={<NewResearchPage />} />
        <Route path="/research/:id/progress" element={<ResearchProgressPage />} />
        <Route path="/reports/:id" element={<ReportPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/batch" element={<BatchResearchPage />} />
        <Route path="/whatsapp" element={<WhatsAppPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
