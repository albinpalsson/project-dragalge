import { createQueryClient } from '@project-dragalge/server-query';
import { createRoot } from 'react-dom/client';
import './index.css';
import { initAnalytics } from './analytics/analytics';
import { UnexpectedErrorBoundary } from './components/UnexpectedErrorBoundary';
import { QueryClientProvider } from './server-query';
import { initTheme } from './theme';
import { App } from './views/App';

initTheme();
initAnalytics();

const rootElement = document.getElementById('app');

if (!rootElement) {
    throw new Error('Expected to find root element with id "app".');
}

const queryClient = createQueryClient();

createRoot(rootElement).render(
    <UnexpectedErrorBoundary>
        <QueryClientProvider client={queryClient}>
            <App />
        </QueryClientProvider>
    </UnexpectedErrorBoundary>,
);
