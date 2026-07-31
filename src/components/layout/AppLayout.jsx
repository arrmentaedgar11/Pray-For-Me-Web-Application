import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';

import Sidebar from '../navigation/Sidebar.jsx';
import { supabase } from '../../lib/supabaseClient.js';

function AppLayout() {
  const location = useLocation();

  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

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

  useEffect(() => {
    const loadProfile = async (user) => {
      if (!user) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);

      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, avatar_url, role')
        .eq('id', user.id)
        .single();

      if (error) {
        console.error('Unable to load user profile:', error.message);
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      setProfile(data);
      setProfileLoading(false);
    };

    const getCurrentUser = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) {
        console.error('Unable to load signed-in user:', error.message);
        setProfileLoading(false);
        return;
      }

      await loadProfile(user);
    };

    getCurrentUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      loadProfile(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const displayName =
    profile?.display_name || 'Guest User';

  const roleLabel =
    profile?.role === 'admin'
      ? 'Administrator'
      : 'Community Member';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((namePart) => namePart.charAt(0).toUpperCase())
    .join('');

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
              {profileLoading ? '...' : initials || 'GU'}
            </div>

            <div>
              <p className="user-name">
                {profileLoading ? 'Loading...' : displayName}
              </p>

              <p className="user-role">
                {profileLoading ? '' : roleLabel}
              </p>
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