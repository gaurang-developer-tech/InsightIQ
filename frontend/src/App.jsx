import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { FilterProvider } from './contexts/FilterContext';
import { Toaster } from 'react-hot-toast';
import ErrorBoundary from './components/layout/ErrorBoundary';
import { PageSkeleton } from './components/ui/LoadingState';

// Lazy Loaded Pages (Code Splitting)
const Login = React.lazy(() => import('./pages/Login'));
const Executive = React.lazy(() => import('./pages/Executive'));
const SalesAnalytics = React.lazy(() => import('./pages/SalesAnalytics'));
const CustomerAnalytics = React.lazy(() => import('./pages/CustomerAnalytics'));
const ProductAnalytics = React.lazy(() => import('./pages/ProductAnalytics'));
const RegionalAnalytics = React.lazy(() => import('./pages/RegionalAnalytics'));
const UploadData = React.lazy(() => import('./pages/UploadData'));
const AskAI = React.lazy(() => import('./pages/AskAI'));
const ScenarioAnalysis = React.lazy(() => import('./pages/ScenarioAnalysis'));
const AnalystWorkspace = React.lazy(() => import('./pages/AnalystWorkspace'));

// New Enterprise Pages
const QuestionsHub = React.lazy(() => import('./pages/QuestionsHub'));
const ExecutiveStory = React.lazy(() => import('./pages/ExecutiveStory'));
const ActionCenter = React.lazy(() => import('./pages/ActionCenter'));
const DecisionTimeline = React.lazy(() => import('./pages/DecisionTimeline'));
const PortfolioMode = React.lazy(() => import('./pages/PortfolioMode'));
const DataManagement = React.lazy(() => import('./pages/DataManagement'));

// Protected Route Wrapper
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }
  
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <FilterProvider>{children}</FilterProvider>;
};

// Public-only Route Wrapper (redirects authenticated users away from /login)
const PublicOnlyRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }
  if (isAuthenticated) return <Navigate to="/" replace />;
  return children;
};

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Toaster
          position="bottom-right"
          containerStyle={{ bottom: 20, right: 20 }}
          toastOptions={{
            style: {
              background: '#1e293b',
              color: '#fff',
              border: '1px solid #334155',
            },
          }}
        />
        <BrowserRouter>
          <Suspense fallback={<div className="min-h-screen bg-slate-950 flex items-center justify-center p-6"><PageSkeleton /></div>}>
            <Routes>
              <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
              <Route path="/architecture" element={<PortfolioMode />} />
              
              {/* New Enterprise Landing */}
              <Route path="/" element={<ProtectedRoute><QuestionsHub /></ProtectedRoute>} />
              <Route path="/story" element={<ProtectedRoute><ExecutiveStory /></ProtectedRoute>} />
              
              {/* Decision Intelligence */}
              <Route path="/actions" element={<ProtectedRoute><ActionCenter /></ProtectedRoute>} />
              <Route path="/timeline" element={<ProtectedRoute><DecisionTimeline /></ProtectedRoute>} />
              
              {/* Analytics Base */}
              <Route path="/dashboard" element={<ProtectedRoute><Executive /></ProtectedRoute>} />
              <Route path="/sales" element={<ProtectedRoute><SalesAnalytics /></ProtectedRoute>} />
              <Route path="/customers" element={<ProtectedRoute><CustomerAnalytics /></ProtectedRoute>} />
              <Route path="/products" element={<ProtectedRoute><ProductAnalytics /></ProtectedRoute>} />
              <Route path="/regional" element={<ProtectedRoute><RegionalAnalytics /></ProtectedRoute>} />
              <Route path="/ask" element={<ProtectedRoute><AskAI /></ProtectedRoute>} />
              <Route path="/scenario" element={<ProtectedRoute><ScenarioAnalysis /></ProtectedRoute>} />
              <Route path="/workspace" element={<ProtectedRoute><AnalystWorkspace /></ProtectedRoute>} />
              <Route path="/upload" element={<ProtectedRoute><UploadData /></ProtectedRoute>} />
              <Route path="/datasets" element={<ProtectedRoute><DataManagement /></ProtectedRoute>} />
              
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
