import { NavLink } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { healthCheck } from '../services/api';

const navItems = [
  { to: '/', icon: '◈', label: 'Dashboard' },
  { to: '/leads', icon: '◉', label: 'Leads' },
  { to: '/ai-insights', icon: '★', label: 'AI Insights' },
  { to: '/analytics', icon: '▣', label: 'Analytics' },
  { to: '/settings', icon: '⚙', label: 'Settings' },
];

export default function Sidebar({ open, onToggle }) {
  const [online, setOnline] = useState(null);

  useEffect(() => {
    healthCheck()
      .then(() => setOnline(true))
      .catch(() => setOnline(false));
  }, []);

  return (
    <aside className={`sidebar ${open ? '' : 'collapsed'}`}>
      <div className="sidebar-brand">
        <span className="logo-icon">⬡</span>
        <span className="brand-text">LEADRECOVER AI</span>
        <span className="sidebar-tagline">AI Lead Recovery Platform</span>
      </div>
      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            end={item.to === '/'}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="ai-status">
          <span
            className={`ai-status-dot ${online === true ? 'online' : online === false ? 'offline' : ''}`}
          />
          <span className="ai-status-label">
            {online === true ? 'Online' : online === false ? 'Offline' : 'Checking...'}
          </span>
        </div>
      </div>
    </aside>
  );
}
