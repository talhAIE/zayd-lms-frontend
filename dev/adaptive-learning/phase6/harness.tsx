// Local-only real UI/transport entry, connected to the synthetic loopback HTTP server.
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {PracticeWorkspace} from '@/components/adaptive-learning/PracticeWorkspace';
import {adaptiveBrowserOwner} from '@/services/adaptiveLearningDiscovery';
import '../../../src/index.css';
import '@/components/adaptive-learning/adaptive-learning.css';
createRoot(document.getElementById('root')!).render(<StrictMode><main className="adaptive-learning"><PracticeWorkspace owner={adaptiveBrowserOwner()!} program="00000000-0000-4000-8000-000000000001" skill="00000000-0000-4000-8000-000000000020"/></main></StrictMode>);
