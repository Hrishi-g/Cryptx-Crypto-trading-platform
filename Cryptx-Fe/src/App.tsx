import { createBrowserRouter, RouterProvider, useLocation, Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import Navbar from './features/auth/Navbar/Navbar';
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import SetPasswordModal from './features/auth/SetPassword/SetPasswordModal';
import { Toaster } from 'react-hot-toast';

const Signup = lazy(() => import('./features/auth/Signup/Signup'));
const Login = lazy(() => import('./features/auth/Login/Login'));
const NotFound = lazy(() => import('./features/auth/NotFound/NotFound'));
const Home = lazy(() => import('./features/auth/Home/Home'));
const Markets = lazy(() => import('./features/auth/Markets/Markets'));
const CoinDetail = lazy(() => import('./features/auth/CoinDetail/CoinDetail'));
const UserProfile = lazy(() => import('./features/user/Profile/UserProfile'));
const BuyCrypto = lazy(() => import('./features/auth/BuyCrypto/BuyCrypto'));
const Portfolio = lazy(() => import('./features/user/Portfolio/Portfolio'));
const WalletHistory = lazy(() => import('./features/user/WalletHistory/WalletHistory'));
const ResetPassword = lazy(() => import('./features/auth/ResetPassword/ResetPassword'));
const OAuth2RedirectHandler = lazy(() => import('./features/auth/OAuth2RedirectHandler/OAuth2RedirectHandler'));

const AppLayout = () => {
  const [user, setUser] = useState<any>(null);
  const [isAuth, setIsAuth] = useState(() => localStorage.getItem('isAuth') === 'true');
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const isInitialMount = useRef(true);
  const location = useLocation();
  const hideNavbarOn: string[] = [];
  const shouldShowNavbar = !hideNavbarOn.includes(location.pathname);

  useEffect(() => {
    // Scroll to the top of the page whenever the route changes
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (user) {
      localStorage.setItem('isAuth', 'true');
      setIsAuth(true);
    } else {
      localStorage.removeItem('isAuth');
      setIsAuth(false);
    }
  }, [user]);

  useEffect(() => {

    const checkSession = async () => {
      try {
        const { apiFetch } = await import('./utils/api');
        const res = await apiFetch(`${import.meta.env.VITE_BACKEND_URL}/auth/check?t=${Date.now()}`, {
          cache: 'no-store'
        });

        if (res.ok) {
          const authData = await res.json();
          setUser(authData);
          
          if (authData.hasPassword === false && !sessionStorage.getItem('skipPasswordPrompt')) {
            setShowPasswordPrompt(true);
          }
        } else {
           setUser(null);
        }
      } catch (err) {
        // Session check failed silently
      }
    };
    
    checkSession();
  }, []);

  // Removed full page loader to allow instant rendering of public pages

  return (
    <div className={`app-container ${user ? "auth-mode" : "guest-mode"}`}>
      {shouldShowNavbar && <Navbar user={user} setUser={setUser} />}
      <main className="app-main">
        <div className="app-main-inner">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: 0.15,
              ease: "easeOut"
            }}
          >
            <Suspense fallback={null}>
              <Outlet context={{ user, setUser, isAuth }} />
            </Suspense>
          </motion.div>
        </div>
      </main>
      {showPasswordPrompt && (
        <SetPasswordModal 
          onClose={() => {
            sessionStorage.setItem('skipPasswordPrompt', 'true');
            setShowPasswordPrompt(false);
          }}
          onSuccess={() => {
            setUser({ ...user, password: 'set' }); // mark password as set
            setShowPasswordPrompt(false);
          }}
        />
      )}
      <Toaster position="top-right" />
    </div>
  );
};

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/signup", element: <Signup /> },
      { path: "/login", element: <Login /> },
      { path: "/markets", element: <Markets /> },
      { path: "/search", element: <Markets /> },
      { path: "/coin/:id", element: <CoinDetail /> },
      { path: "/trade/:id", element: <CoinDetail /> },
      { path: "/buy/:id", element: <BuyCrypto /> },
      { path: "/profile", element: <UserProfile /> },
      { path: "/portfolio", element: <Portfolio /> },
      { path: "/wallet/history", element: <WalletHistory /> },
      { path: "/transactions", element: <WalletHistory /> },
      { path: "/reset-password", element: <ResetPassword /> },
      { path: "/oauth2-redirect", element: <OAuth2RedirectHandler /> },
      { path: "*", element: <NotFound /> }
    ]
  }
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;