// Import routing components from React Router
import { Route, Routes } from 'react-router';

// Import the shared application layout
import AppLayout from './components/layout/AppLayout.jsx';

// Import all application pages
import Home from './pages/Home/Home.jsx';
import Login from './pages/Login/Login.jsx';
import Register from './pages/Register/Register.jsx';
import ForgotPassword from './pages/ForgotPassword/ForgotPassword.jsx';
import Requests from './pages/Requests/Requests.jsx';
import RequestDetails from './pages/RequestDetails/RequestDetails.jsx';
import AddRequest from './pages/AddRequest/AddRequest.jsx';
import Activity from './pages/Activity/Activity.jsx';
import Profile from './pages/Profile/Profile.jsx';
import NotFound from './pages/NotFound/NotFound.jsx';

function App() {
  return (
    <Routes>

      {/* pages that don't require  main application layout */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      {/* Pages inside the main application layout */}
      <Route element={<AppLayout />}>

        {/* Dashboard/Home page */}
        <Route index element={<Home />} />

        {/* Prayer request pages */}
        <Route path="/requests" element={<Requests />} />

        {/* Shows details for a selected prayer request */}
        <Route
          path="/requests/:requestId"
          element={<RequestDetails />}
        />

        {/* Form to create a new prayer request */}
        <Route path="/add-request" element={<AddRequest />} />

        {/* Activity and profile pages */}
        <Route path="/activity" element={<Activity />} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      {/* If the page doesn't exist, show the 404 page */}
      <Route path="*" element={<NotFound />} />

    </Routes>
  );
}

export default App;