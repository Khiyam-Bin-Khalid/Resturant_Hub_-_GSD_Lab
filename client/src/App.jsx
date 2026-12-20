import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from './lib/auth';
import AdminLayout from './components/AdminLayout';
import { Spinner } from './components/ui';
import ErrorBoundary from './components/ErrorBoundary';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Restaurants from './pages/Restaurants';
import AddRestaurant from './pages/AddRestaurant';
import RestaurantDetail from './pages/RestaurantDetail';
import UploadMenu from './pages/UploadMenu';
import Menus from './pages/Menus';
import Subscriptions from './pages/Subscriptions';
import Displays from './pages/Displays';
import CloudResources from './pages/CloudResources';
import Monitoring from './pages/Monitoring';
import ActivityLog from './pages/ActivityLog';
import Display from './pages/Display';
import ManagerHome from './pages/manager/ManagerHome';
import MenuEditor from './pages/manager/MenuEditor';
import DisplaySettings from './pages/manager/DisplaySettings';
import ManagerSubscription from './pages/manager/ManagerSubscription';

/** Signed in with the right role; otherwise to sign-in, or to the user's own start page. (The API checks again.) */
function RequireRole({ role, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking)
    return (
      <div className="grid h-full place-items-center">
        <Spinner label="Opening workspace" />
      </div>
    );
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return children;
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname} fullScreen>
    <Routes>
      <Route path="/display/:rid" element={<Display />} />
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RequireRole role="super_admin">
            <AdminLayout />
          </RequireRole>
        }
      >
        <Route index element={<Overview />} />
        <Route path="restaurants" element={<Restaurants />} />
        <Route path="restaurants/new" element={<AddRestaurant />} />
        <Route path="restaurants/:rid" element={<RestaurantDetail />} />
        <Route path="restaurants/:rid/upload" element={<UploadMenu />} />
        <Route path="restaurants/:rid/menu" element={<MenuEditor />} />
        <Route path="restaurants/:rid/display" element={<DisplaySettings />} />
        <Route path="menus" element={<Menus />} />
        <Route path="subscriptions" element={<Subscriptions />} />
        <Route path="displays" element={<Displays />} />
        <Route path="cloud" element={<CloudResources />} />
        <Route path="monitoring" element={<Monitoring />} />
        <Route path="activity" element={<ActivityLog />} />
      </Route>
      <Route
        path="/manager"
        element={
          <RequireRole role="restaurant_manager">
            <AdminLayout />
          </RequireRole>
        }
      >
        <Route index element={<ManagerHome />} />
        <Route path="menu" element={<MenuEditor />} />
        <Route path="display" element={<DisplaySettings />} />
        <Route path="subscription" element={<ManagerSubscription />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </ErrorBoundary>
  );
}
