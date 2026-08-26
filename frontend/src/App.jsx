import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import Dashboard from './pages/Dashboard';
import Leads from './pages/Leads';
import LeadDetail from './pages/LeadDetail';
import AIInsights from './pages/AIInsights';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';

const pageTitles = {
  '/': 'Dashboard',
  '/leads': 'Lead Management',
  '/ai-insights': 'AI Insights',
  '/analytics': 'Analytics',
  '/settings': 'Settings',
};

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (query) => {
    setSearchQuery(query);
  };

  return (
    <div className="app-layout">
      <Sidebar open={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
      <div className={`main-area ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
        <Topbar
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
          onSearch={handleSearch}
        />
        <main className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/leads" element={<Leads searchQuery={searchQuery} />} />
            <Route path="/leads/:id" element={<LeadDetail />} />
            <Route path="/ai-insights" element={<AIInsights />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
