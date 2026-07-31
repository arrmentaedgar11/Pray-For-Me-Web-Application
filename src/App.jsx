import { Route, Routes } from 'react-router';

import AppLayout from './components/layout/AppLayout.jsx';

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
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route element={<AppLayout />}>
        <Route index element={<Home />} />
        <Route path="/requests" element={<Requests />} />
        <Route
          path="/requests/:requestId"
          element={<RequestDetails />}
        />
        <Route path="/add-request" element={<AddRequest />} />
        <Route path="/activity" element={<Activity />} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;