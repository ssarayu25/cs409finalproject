import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

export default function PageLayout() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className="page-container">
        <Outlet />
      </main>
      <footer className="site-footer page-container">
        IlliniPlan · UIUC course schedule generator
      </footer>
    </div>
  );
}
