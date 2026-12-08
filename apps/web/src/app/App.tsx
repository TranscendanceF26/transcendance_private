// Owned by platform.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { ToastProvider } from '../ui/Toast';
import { Shell } from './Shell';
import { routes } from './routes';

const queryClient = new QueryClient();
const page = ({ path, element: Page }: (typeof routes)[number]) => ({ path, element: <Page /> });
const router = createBrowserRouter([
  ...routes.filter((r) => r.bare).map(page),
  {
    element: <Shell />,
    children: [
      { index: true, element: <Navigate to="/data" replace /> },
      ...routes.filter((r) => !r.bare).map(page),
      { path: '*', element: <p className="text-muted">Page not found.</p> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  );
}
