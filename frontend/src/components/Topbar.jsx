import { useLocation } from 'react-router-dom';

export default function Topbar({ onMenuToggle, onSearch }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="menu-toggle" onClick={onMenuToggle} aria-label="Toggle navigation">
          {'☰'}
        </button>
      </div>
      <div className="topbar-search">
        <input
          type="text"
          placeholder="Search leads, industries..."
          onChange={(e) => onSearch && onSearch(e.target.value)}
          aria-label="Search"
        />
        <span className="demo-badge" style={{ marginLeft: 8 }}>DEMO</span>
      </div>
    </header>
  );
}
