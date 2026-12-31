import { Navigate, createBrowserRouter } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { ServiceDataProvider } from './context/ServiceDataContext'
import AlgorithmsPage from './pages/AlgorithmsPage'
import CheckFlowPage from './pages/CheckFlowPage'
import FlowsPage from './pages/FlowsPage'
import GenerateFlowPage from './pages/GenerateFlowPage'
import InputsPage from './pages/InputsPage'
import NotFoundPage from './pages/NotFoundPage'
import RepositoryPage from './pages/RepositoryPage'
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
      { path: 'generate', element: <GenerateFlowPage /> },
      { path: 'check', element: <CheckFlowPage /> },
      {
        path: 'repository',
        element: <RepositoryPage />,
        children: [
          { index: true, element: <Navigate to="/repository/algorithms" replace /> },
          { path: 'algorithms', element: <AlgorithmsPage /> },
          { path: 'inputs', element: <InputsPage /> },
          { path: 'flows', element: <FlowsPage /> },
        ],
      },
      { path: 'algorithms', element: <Navigate to="/repository/algorithms" replace /> },
      { path: 'inputs', element: <Navigate to="/repository/inputs" replace /> },
      { path: 'flows', element: <Navigate to="/repository/flows" replace /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
