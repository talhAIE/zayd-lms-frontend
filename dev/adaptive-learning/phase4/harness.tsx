// Test-only browser entry: real workspace/transport, synthetic intercepted HTTP.
import {createRoot} from 'react-dom/client';
import {DiagnosticWorkspace} from '@/components/adaptive-learning/DiagnosticWorkspace';
import {adaptiveBrowserOwner} from '@/services/adaptiveLearningDiscovery';
import '../../../src/index.css';
import '@/components/adaptive-learning/adaptive-learning.css';
createRoot(document.getElementById('root')!).render(<main className="adaptive-learning"><DiagnosticWorkspace owner={adaptiveBrowserOwner()!} program="00000000-0000-4000-8000-000000000001"/></main>);
