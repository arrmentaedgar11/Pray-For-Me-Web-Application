
import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';

import Sidebar from '../navigation/Sidebar.jsx';
import { supabase } from '../../lib/supabaseClient.js';

function AppLayout() {
  const location = useLocation();

  // Stores the user's profile
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  // Page titles shown in the header
  const pageTitles = {
    '/': 'Dashboard',
    '/requests': 'Prayer Requests',
    '/add-request': 'Add Prayer Request',
    '/profile': 'Profile',
  };

  // Checks if the user is viewing a request
  const isRequestDetailsPage =
    location.pathname.startsWith('/requests/') &&
    location.pathname !== '/requests';

  const currentPageTitle = isRequestDetailsPage
    ? 'Prayer Request Details'
    : pageTitles[location.pathname] || 'Pray For Me';

  useEffect(() => {
    // Gets the user's profile from Supabase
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

    // Checks the current signed-in user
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

    // Updates the profile when login changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      loadProfile(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Uses the profile name in the header
  const displayName =
    profile?.display_name || 'Guest User';

  const roleLabel =
    profile?.role === 'admin'
      ? 'Administrator'
      : 'Community Member';

  // Creates initials for the avatar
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
        {/* Page header */}
        <header className="app-header">
          <div>
            <p className="app-header-eyebrow">
              Pray For Me Community
            </p>

            <h1 className="app-header-title">
              {currentPageTitle}
            </h1>
          </div>

          {/* User information */}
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

        {/* Displays the current page */}
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;
