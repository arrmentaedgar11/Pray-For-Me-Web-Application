
import { Route, Routes } from "react-router";

// Main application layout
import AppLayout from "./components/layout/AppLayout.jsx";

// Protects pages that require login
import ProtectedRoute from "./components/auth/ProtectedRoute.jsx";

// Protects administrator pages
import AdminRoute from "./components/admin/AdminRoute.jsx";
import ContentEditor from "./components/admin/ContentEditor.jsx";

// Application pages
import Home from "./pages/Home/Home.jsx";
import Login from "./pages/Login/Login.jsx";
import Register from "./pages/Register/Register.jsx";
import ConfirmEmail from "./pages/Register/ConfirmEmail.jsx";
import ForgotPassword from "./pages/ForgotPassword/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword/ResetPassword.jsx";
import Requests from "./pages/Requests/Requests.jsx";
import RequestDetails from "./pages/RequestDetails/RequestDetails.jsx";
import AddRequest from "./pages/AddRequest/AddRequest.jsx";
import EditRequest from "./pages/EditRequest/EditRequest.jsx";
import Profile from "./pages/Profile/Profile.jsx";
import AdminDashboard from "./pages/Admin/AdminDashboard.jsx";
import NotFound from "./pages/NotFound/NotFound.jsx";

function App() {
  return (
    <Routes>
      {/* Login, registration, and account recovery pages */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/auth/confirm" element={<ConfirmEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Checks if the user is logged in */}
      <Route element={<ProtectedRoute />}>
        {/* Main application pages */}
        <Route element={<AppLayout />}>
          {/* Dashboard */}
          <Route index element={<Home />} />

          {/* Prayer requests */}
          <Route path="/requests" element={<Requests />} />

          {/* Individual prayer request */}
          <Route
            path="/requests/:requestId"
            element={<RequestDetails />}
          />

          {/* Add a prayer request */}
          <Route path="/add-request" element={<AddRequest />} />

          {/* Edit an existing prayer request */}
          <Route
            path="/requests/:requestId/edit"
            element={<EditRequest />}
          />

          {/* User profile */}
          <Route path="/profile" element={<Profile />} />

          {/* Administrator pages */}
          <Route element={<AdminRoute />}>
            <Route
              path="/admin"
              element={<AdminDashboard />}
            />

            <Route
              path="/admin/content"
              element={<ContentEditor />}
            />
          </Route>
        </Route>
      </Route>

      {/* 404 page */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;
