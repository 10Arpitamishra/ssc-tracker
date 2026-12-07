import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { UIProvider } from './components/UIContext';
import Analytics from './pages/Analytics';
import CalendarPage from './pages/Calendar';
import Dashboard from './pages/Dashboard';
import Mocks from './pages/Mocks';
import Notes from './pages/Notes';
import Planner from './pages/Planner';
import Questions from './pages/Questions';
import Revision from './pages/Revision';
import SettingsPage from './pages/Settings';
import StaticGK from './pages/StaticGK';
import Syllabus from './pages/Syllabus';
import Targets from './pages/Targets';
import Vocabulary from './pages/Vocabulary';

// HashRouter keeps deep links working on static hosts such as GitHub Pages.
export default function App() {
  return (
    <HashRouter>
      <UIProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/targets" element={<Targets />} />
            <Route path="/planner" element={<Planner />} />
            <Route path="/syllabus" element={<Syllabus />} />
            <Route path="/questions" element={<Questions />} />
            <Route path="/vocabulary" element={<Vocabulary />} />
            <Route path="/static-gk" element={<StaticGK />} />
            <Route path="/mocks" element={<Mocks />} />
            <Route path="/revision" element={<Revision />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </UIProvider>
    </HashRouter>
  );
}
