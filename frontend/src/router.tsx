import { Navigate, createBrowserRouter } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { ServiceDataProvider } from './context/ServiceDataContext'
import AlgorithmsPage from './pages/AlgorithmsPage'
import FlowsPage from './pages/FlowsPage'
import InputsPage from './pages/InputsPage'
import NotFoundPage from './pages/NotFoundPage'
import QuickRunPage from './pages/QuickRunPage'
import WorkflowPage from './pages/workflow/WorkflowPage'

export const router = createBrowserRouter([
  {
    element: (
      <ServiceDataProvider>
        <AppLayout />
      </ServiceDataProvider>
    ),
    children: [
      { index: true, element: <Navigate to="/workflow/upload-algorithm" replace /> },
      { path: 'workflow', element: <Navigate to="/workflow/upload-algorithm" replace /> },
      { path: 'workflow/:step', element: <WorkflowPage /> },
      { path: 'quick', element: <QuickRunPage /> },
      { path: 'algorithms', element: <AlgorithmsPage /> },
      { path: 'inputs', element: <InputsPage /> },
      { path: 'flows', element: <FlowsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
