/* ── App ──
   Root app with Redux providers, router, auth session awareness and
   cross-route hash scrolling.
──────────────────────────────────────────────────────────── */

import { BrowserRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { AppRouter } from '@/app/router';
import { ScrollToHash } from '@/app/ScrollToHash';

function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <ScrollToHash />
        <AppRouter />
      </BrowserRouter>
    </AppProviders>
  );
}

export default App;
