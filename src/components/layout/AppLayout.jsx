import { Outlet, useLocation } from 'react-router';
import Sidebar from '../navigation/Sidebar.jsx';

function AppLayout() {
  const location = useLocation();

  const pageTitles = {
    '/': 'Dashboard',
    '/requests': 'Prayer Requests',
    '/add-request': 'Add Prayer Request',
    '/activity': 'Activity',
    '/profile': 'Profile',
  };

  const isRequestDetailsPage =
    location.pathname.startsWith('/requests/') &&
    location.pathname !== '/requests';

  const currentPageTitle = isRequestDetailsPage
    ? 'Prayer Request Details'
    : pageTitles[location.pathname] || 'Pray For Me';

  return (
    <div className="app-layout">
      <Sidebar />

      <div className="app-main">
        <header className="app-header">
          <div>
            <p className="app-header-eyebrow">
              Pray For Me Community
            </p>

            <h1 className="app-header-title">
              {currentPageTitle}
            </h1>
          </div>

          <div className="user-summary">
            <div className="user-avatar" aria-hidden="true">
              EA
            </div>

            <div>
              <p className="user-name">Guest User</p>
              <p className="user-role">Community Member</p>
            </div>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;