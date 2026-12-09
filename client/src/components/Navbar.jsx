import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { googleLogout } from '@react-oauth/google';

const links = [
  { to: '/courses', label: 'Courses' },
  { to: '/schedule', label: 'Schedule Generator' },
  { to: '/saved-schedules', label: 'My Schedules' },
  { to: '/degree-audit', label: 'Degree Progress' },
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
          <button
            type="button"
            onClick={() => {
              googleLogout();
              localStorage.removeItem('illiniPlanUser');
              sessionStorage.removeItem('illiniPlanToken');
              window.location.href = '/';
            }}
            style={{
              background: 'transparent',
              color: 'white',
              border: '1px solid white',
              borderRadius: '20px',
              padding: '3px 8px',
              fontSize: '12px',
              width: 'fit-content',
              cursor: 'pointer'
            }}
          >
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
