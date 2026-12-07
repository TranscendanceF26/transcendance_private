// Owned by platform.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { Shell } from './Shell';
import { routes } from './routes';

const queryClient = new QueryClient();
const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { index: true, element: <Navigate to="/data" replace /> },
      ...routes.map(({ path, element: Page }) => ({ path, element: <Page /> })),
      { path: '*', element: <p className="text-muted">Page not found.</p> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
