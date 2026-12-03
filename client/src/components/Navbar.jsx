import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

const links = [
  { to: '/courses', label: 'Courses' },
  { to: '/schedule', label: 'My Schedule' },
  { to: '/degree-audit', label: 'Degree Progress' },
  { to: '/saved-schedules', label: 'Saved Schedules' },
  { to: '/walking-distance', label: 'Walking Distance' },
  { to: '/assistant', label: 'AI Assistant' },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="nav-container">
        <Link className="brand" to="/" onClick={() => setMenuOpen(false)}>
          IlliniPlan
        </Link>
        <button
          className="menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
        <nav
          id="primary-navigation"
          aria-label="Main navigation"
          className={menuOpen ? 'nav-links nav-links-open' : 'nav-links'}
        >
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
