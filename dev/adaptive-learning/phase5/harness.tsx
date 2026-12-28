// Local test entry: actual path workspace and transport, intercepted synthetic HTTP.
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {PathWorkspace} from '@/components/adaptive-learning/PathWorkspace';
import {adaptiveBrowserOwner} from '@/services/adaptiveLearningDiscovery';
import '../../../src/index.css';
import '@/components/adaptive-learning/adaptive-learning.css';
createRoot(document.getElementById('root')!).render(<StrictMode><main className="adaptive-learning"><PathWorkspace owner={adaptiveBrowserOwner()!} program="00000000-0000-4000-8000-000000000001"/></main></StrictMode>);
