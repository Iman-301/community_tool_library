import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useState } from 'react';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const closeMobile = () => setMobileOpen(false);

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="navbar-inner container">
          <NavLink to="/" className="brand" onClick={closeMobile}>
            <span className="brand-icon">🔧</span>
            <span>Tool Library</span>
          </NavLink>

          <button
            className="mobile-menu-btn"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            ☰
          </button>

          <nav className={`nav-links ${mobileOpen ? 'open' : ''}`}>
            {user ? (
              <>
                <NavLink to="/" end onClick={closeMobile}>
                  Browse
                </NavLink>
                <NavLink to="/my-tools" onClick={closeMobile}>
                  My Tools
                </NavLink>
                <NavLink to="/requests" onClick={closeMobile}>
                  Requests
                </NavLink>
                <NavLink to={`/profile/${user.id}`} onClick={closeMobile}>
                  Profile
                </NavLink>
                {user.role === 'admin' && (
                  <NavLink to="/admin" onClick={closeMobile}>
                    Admin
                  </NavLink>
                )}
                <button className="btn btn-ghost" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" onClick={closeMobile}>
                  Login
                </NavLink>
                <NavLink to="/register" onClick={closeMobile}>
                  Register
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="main-content container">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">
          <p>Community Tool Library — Share tools, build community</p>
        </div>
      </footer>
    </div>
  );
}
