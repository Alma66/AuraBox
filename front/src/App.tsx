import React, { lazy, Suspense, useState, useEffect, useCallback, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import api from './api/config';
import { User, UserRole } from './types/user';
import { userFromToken } from './utils/session';
import { isNativeApp } from './utils/native';

import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import FloatingButtons from './components/common/FloatingButtons';
import PrivateRoute from './components/common/PrivateRoute';
import PendingTermsGate from './components/common/PendingTermsGate';
import NativeShell from './components/native/NativeShell';
import NativeRoleNotice from './components/native/NativeRoleNotice';
import EntrepreneurLayout from './components/entrepreneur/layout/EntrepreneurLayout';
import AdminLayout from './components/admin/layout/AdminLayout';
import { isAdminPublicSiteAllowed, resetAdminPublicSite } from './utils/adminLanding';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  userRole: UserRole | null;
  loading: boolean;
  login: (user: User) => Promise<User>;
  logout: () => void;
  updateUser: (changes: Partial<User>) => void;
}

const HomePage = lazy(() => import('./pages/HomePage'));
const ExploreClubsPage = lazy(() => import('./pages/ExploreClubsPage'));
const FAQPage = lazy(() => import('./pages/FAQPage'));
const AboutUsPage = lazy(() => import('./pages/AboutUsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const DeliverySurveyPage = lazy(() => import('./pages/client/DeliverySurveyPage'));
const CheckoutResultPage = lazy(() => import('./pages/client/CheckoutResultPage'));
const ClubReviewsPage = lazy(() => import('./pages/ClubReviewsPage'));
const PlatformRulesPage = lazy(() => import('./pages/PlatformRulesPage'));
const SubscriptionPlanDetailPage = lazy(() => import('./pages/SubscriptionPlanDetailPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const CompleteProfilePage = lazy(() => import('./pages/CompleteProfilePage'));
const CompleteClubPage = lazy(() => import('./pages/CompleteClubPage'));
const WorkWithUsPage = lazy(() => import('./pages/WorkWithUsPage'));
const JobApplicationPage = lazy(() => import('./pages/JobApplicationPage'));
const NewsletterUnsubscribePage = lazy(() => import('./pages/NewsletterUnsubscribePage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const NativeForgotPasswordPage = lazy(() => import('./pages/native/NativeForgotPasswordPage'));
const NativeHomePage = lazy(() => import('./pages/native/NativeHomePage'));
const NativeExplorePage = lazy(() => import('./pages/native/NativeExplorePage'));
const NativeClubDetailPage = lazy(() => import('./pages/native/NativeClubDetailPage'));
const NativePlanDetailPage = lazy(() => import('./pages/native/NativePlanDetailPage'));
const NativeCartPage = lazy(() => import('./pages/native/NativeCartPage'));
const NativeOrdersPage = lazy(() => import('./pages/native/NativeOrdersPage'));
const NativeAccountPage = lazy(() => import('./pages/native/NativeAccountPage'));
const NativeAccountSectionPage = lazy(() => import('./pages/native/NativeAccountSectionPage'));
const NativeWishlistPage = lazy(() => import('./pages/native/NativeWishlistPage'));
const NativeReviewsPage = lazy(() => import('./pages/native/NativeReviewsPage'));
const NativeLoginPage = lazy(() => import('./pages/native/NativeLoginPage'));
const NativeRegisterPage = lazy(() => import('./pages/native/NativeRegisterPage'));
const NativeCompleteProfilePage = lazy(() => import('./pages/native/NativeCompleteProfilePage'));
const UserProfilePage = lazy(() => import('./pages/client/UserProfilePage'));
const UserSubscriptionsPage = lazy(() => import('./pages/client/UserSubscriptionsPage'));
const OrderHistoryPage = lazy(() => import('./pages/client/OrderHistoryPage'));
const WishlistPage = lazy(() => import('./pages/client/WishlistPage'));
const CartPage = lazy(() => import('./pages/client/CartPage'));
const CheckoutPage = lazy(() => import('./pages/client/CheckoutPage'));
const MisReviewsPage = lazy(() => import('./pages/client/MisReviewsPage'));
const CustomerMessagesPage = lazy(() => import('./pages/client/CustomerMessagesPage'));
const ClubDetailPage = lazy(() => import('./pages/entrepreneur/club/myClub/ClubDetailPage'));
const HistoryPage = lazy(() => import('./pages/entrepreneur/club/myClub/HistoryPage'));
const TermsAndConditionsPage = lazy(() => import('./pages/entrepreneur/club/legal/TermsAndConditionsPage'));
const PrivacyAndSecurityPolicyPage = lazy(() => import('./pages/entrepreneur/club/legal/PrivacyAndSecurityPolicyPage'));
const EntrepreneurDashboardPage = lazy(() => import('./pages/entrepreneur/EntrepreneurDashboardPage'));
const EntrepreneurProfilePage = lazy(() => import('./pages/entrepreneur/EntrepreneurProfilePage'));
const MyClubPage = lazy(() => import('./pages/entrepreneur/club/myClub/MyClubPage'));
const PlansAndBoxesPage = lazy(() => import('./pages/entrepreneur/club/myClub/PlansAndBoxesPage'));
const SubscriptionDetailForEntrepreneurPage = lazy(() => import('./pages/entrepreneur/club/myClub/SubscriptionDetailForEntrepreneurPage'));
const CustomersPage = lazy(() => import('./pages/entrepreneur/operations/clients/CustomersPage'));
const ShipmentsPage = lazy(() => import('./pages/entrepreneur/operations/logistics/ShipmentsPage'));
const MarketingPage = lazy(() => import('./pages/entrepreneur/marketing_and_communication/MarketingPage'));
const CommunityPage = lazy(() => import('./pages/entrepreneur/marketing_and_communication/CommunityPage'));
const AnalyticsPage = lazy(() => import('./pages/entrepreneur/administration_tools/AnalyticsPage'));
const SettingsPage = lazy(() => import('./pages/entrepreneur/administration_tools/SettingsPage'));
const FinancePage = lazy(() => import('./pages/entrepreneur/management_and_finance/FinancePage'));
const InventoryPage = lazy(() => import('./pages/entrepreneur/management_and_finance/InventoryPage'));
const AdminSiteContentPage = lazy(() => import('./pages/admin/AdminSiteContentPage'));
const AdminInboxPage = lazy(() => import('./pages/admin/AdminInboxPage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AdminClubsPage = lazy(() => import('./pages/admin/AdminClubsPage'));
const AdminLicensesPage = lazy(() => import('./pages/admin/AdminLicensesPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage'));
const AdminRulesPage = lazy(() => import('./pages/admin/AdminRulesPage'));
const AdminAdminsPage = lazy(() => import('./pages/admin/AdminAdminsPage'));
const AdminCustomerDetailPage = lazy(() => import('./pages/admin/AdminCustomerDetailPage'));
const AdminCatalogsPage = lazy(() => import('./pages/admin/AdminCatalogsPage'));
const AdminAuditPage = lazy(() => import('./pages/admin/AdminAuditPage'));
const AdminProfilePage = lazy(() => import('./pages/admin/AdminProfilePage'));

const PageFallback: React.FC = () => (
  <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-aurora-navy/10 border-t-aurora-terracotta" />
    <span className="sr-only">Cargando…</span>
  </div>
);

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const fetchManagedClubId = async (): Promise<string | undefined> => {
  try {
    const response = await api.get('/entrepreneurs/me');
    const data = response.data?.data ?? response.data;
    return data.managedClubId ? String(data.managedClubId) : undefined;
  } catch {
    return undefined;
  }
};

const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('access_token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const baseUser = userFromToken(token);
        if (baseUser.role === 'entrepreneur') {
          baseUser.managedClubId = await fetchManagedClubId();
        }
        setUser(baseUser);
        setUserRole(baseUser.role);
        setIsAuthenticated(true);
      } catch {
        localStorage.removeItem('access_token');
      } finally {
        setLoading(false);
      }
    };
    initAuth();
  }, []);

const login = useCallback(async (loggedInUser: User): Promise<User> => {
  const finalUser: User = { ...loggedInUser };
  resetAdminPublicSite();
  if (finalUser.role === 'entrepreneur' && !finalUser.managedClubId) {
    finalUser.managedClubId = await fetchManagedClubId();
  }
  setUser(finalUser);
  setUserRole(finalUser.role);
  setIsAuthenticated(true);
  return finalUser;
}, []);

const logout = useCallback(() => {
  resetAdminPublicSite();
  setUser(null);
  setUserRole(null);
  setIsAuthenticated(false);
  localStorage.removeItem('access_token');
}, []);

  const updateUser = useCallback((changes: Partial<User>) => {
    setUser((current) => (current ? { ...current, ...changes } : current));
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, userRole, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

const Logout: React.FC = () => {
  const { logout } = useAuth();
  useEffect(() => {
    logout();
  }, [logout]);
  return <Navigate to="/" replace />;
};

const ClubRedirect: React.FC<{ to: string; search: string }> = ({ to, search }) => {
  const { clubId } = useParams<{ clubId: string }>();
  return <Navigate to={`/entrepreneur/club/${clubId}/${to}${search}`} replace />;
};

const ShipmentsRedirect: React.FC<{ search: string }> = ({ search }) => {
  const { clubId } = useParams<{ clubId: string }>();
  return <Navigate to={`/entrepreneur/club/${clubId}/shipments${search}`} replace />;
};

const CustomersRedirect: React.FC<{ tab: 'subscriptions' | 'directory' }> = ({ tab }) => {
  const { clubId, customerId } = useParams<{ clubId: string; customerId?: string }>();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set('tab', tab);
  if (customerId) params.set('customerId', customerId);
  return <Navigate to={`/entrepreneur/club/${clubId}/customers?${params.toString()}`} replace />;
};

const PlansRedirect: React.FC<{ tab: 'plans' | 'boxes' }> = ({ tab }) => {
  const { clubId, subscriptionTypeId } = useParams<{ clubId: string; subscriptionTypeId?: string }>();
  const params = new URLSearchParams({ tab });
  if (subscriptionTypeId) params.set('plan', subscriptionTypeId);
  return <Navigate to={`/entrepreneur/club/${clubId}/plans?${params.toString()}`} replace />;
};

const MyClubRedirect: React.FC<{ tab: 'profile' | 'history' | 'media' }> = ({ tab }) => {
  const { clubId } = useParams<{ clubId: string }>();
  return <Navigate to={`/entrepreneur/club/${clubId}/my-club?tab=${tab}`} replace />;
};

const LegalSectionRedirect: React.FC = () => {
  const { clubId, section } = useParams<{ clubId: string; section: string }>();
  return <Navigate to={`/entrepreneur/club/${clubId}/settings?tab=legal&doc=${section ?? 'terms'}`} replace />;
};

const AUTH_PATHS = ['/login', '/register', '/logout', '/forgot-password', '/reset-password'];
const CLUB_SETUP_ALLOWED_PATHS = ['/register/complete-club', '/logout', '/platform-rules'];

const AppContent: React.FC = () => {
  const { user, userRole, isAuthenticated, logout, login, loading } = useAuth();
  const { pathname } = useLocation();

  const pr = (roles: UserRole[], element: React.ReactNode) => (
    <PrivateRoute isAuthenticated={isAuthenticated} allowedRoles={roles} userRole={userRole} loading={loading}>
      {element}
    </PrivateRoute>
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-aurora-cream">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-aurora-navy/15 border-t-aurora-terracotta" />
      </div>
    );
  }

  if (isNativeApp() && isAuthenticated && (userRole === 'entrepreneur' || userRole === 'admin')) {
    return <NativeRoleNotice role={userRole} onLogout={logout} />;
  }

  const entrepreneurWithoutClub = isAuthenticated && userRole === 'entrepreneur' && !user?.managedClubId;

  if (entrepreneurWithoutClub && !CLUB_SETUP_ALLOWED_PATHS.includes(pathname)) {
    return <Navigate to="/register/complete-club" replace />;
  }

  const isPanel =
    isAuthenticated &&
    userRole === 'entrepreneur' &&
    !AUTH_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  const isAdminPanel = isAuthenticated && userRole === 'admin' && pathname.startsWith('/admin');

  const routes = (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route
          path="/"
          element={
            isPanel ? (
              <Navigate to="/entrepreneur/dashboard" replace />
              ) : isAuthenticated && userRole === 'admin' && !isAdminPublicSiteAllowed() ? (
                <Navigate to="/admin/dashboard" replace />
              ) : isNativeApp() ? (
              <NativeHomePage />
            ) : (
              <HomePage />
            )
          }
        />
        <Route path="/explore" element={isNativeApp() ? <NativeExplorePage /> : <ExploreClubsPage />} />
        <Route path="/faq" element={<FAQPage />} />
        <Route path="/about-us" element={<AboutUsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/platform-rules" element={<PlatformRulesPage />} />

        <Route path="/club/:clubId" element={isNativeApp() ? <NativeClubDetailPage /> : <ClubDetailPage />} />
        <Route path="/club/:clubId/history" element={<HistoryPage />} />
        <Route path="/club/:clubId/terms-and-conditions" element={<TermsAndConditionsPage />} />
        <Route path="/club/:clubId/privacy-and-security" element={<PrivacyAndSecurityPolicyPage />} />
        <Route
          path="/club/:clubId/plan/:planId"
          element={isNativeApp() ? <NativePlanDetailPage /> : <SubscriptionPlanDetailPage />}
        />
        <Route path="/club/:clubId/reviews" element={<ClubReviewsPage />} />
        <Route path="/newsletter/unsubscribe" element={<NewsletterUnsubscribePage />} />

        <Route path="/login" element={isNativeApp() ? <NativeLoginPage onLogin={login} /> : <LoginPage onLogin={login} />} />
        <Route path="/forgot-password" element={isNativeApp() ? <NativeForgotPasswordPage /> : <ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/logout" element={<Logout />} />
        <Route
          path="/register"
          element={isNativeApp() ? <NativeRegisterPage accountType="customer" /> : <RegisterPage accountType="customer" />}
        />
        <Route
          path="/register/entrepreneur"
          element={isNativeApp() ? <NativeRegisterPage accountType="entrepreneur" /> : <RegisterPage accountType="entrepreneur" />}
        />
        <Route path="/work-with-us" element={<WorkWithUsPage />} />
        <Route path="/work-with-us/job-application" element={<JobApplicationPage />} />
        <Route
          path="/register/complete-profile"
          element={isNativeApp() ? <NativeCompleteProfilePage /> : <CompleteProfilePage />}
        />
        <Route path="/register/complete-club" element={<CompleteClubPage />} />

        <Route path="/customer/profile" element={pr(['customer'], isNativeApp() ? <NativeAccountPage /> : <UserProfilePage />)} />
        <Route
          path="/customer/account/:section"
          element={pr(['customer'], isNativeApp() ? <NativeAccountSectionPage /> : <Navigate to="/customer/profile" replace />)}
        />
        <Route
          path="/customer/subscriptions"
          element={pr(['customer'], isNativeApp() ? <NativeOrdersPage /> : <UserSubscriptionsPage />)}
        />
        <Route path="/customer/orders" element={pr(['customer'], isNativeApp() ? <NativeOrdersPage /> : <OrderHistoryPage />)} />
        <Route path="/customer/reviews" element={pr(['customer'], isNativeApp() ? <NativeReviewsPage /> : <MisReviewsPage />)} />
        <Route path="/customer/notifications" element={pr(['customer'], <NotificationsPage />)} />
        <Route path="/customer/messages" element={pr(['customer'], <CustomerMessagesPage />)} />
        <Route path="/customer/survey/:shipmentId" element={pr(['customer'], <DeliverySurveyPage />)} />
        <Route path="/customer/wishlist" element={pr(['customer'], isNativeApp() ? <NativeWishlistPage /> : <WishlistPage />)} />
        <Route path="/cart" element={pr(['customer'], isNativeApp() ? <NativeCartPage /> : <CartPage />)} />
        <Route path="/checkout" element={pr(['customer'], <CheckoutPage />)} />
        <Route path="/checkout/result" element={pr(['customer'], <CheckoutResultPage />)} />

        <Route path="/entrepreneur/dashboard" element={pr(['entrepreneur'], <EntrepreneurDashboardPage />)} />
        <Route path="/entrepreneur/profile" element={pr(['entrepreneur'], <EntrepreneurProfilePage />)} />

        <Route path="/entrepreneur/club/:clubId/my-club" element={pr(['entrepreneur'], <MyClubPage />)} />
        <Route path="/entrepreneur/club/:clubId/gestionar-imagenes" element={pr(['entrepreneur'], <MyClubRedirect tab="media" />)} />

        <Route path="/entrepreneur/club/:clubId/plans" element={pr(['entrepreneur'], <PlansAndBoxesPage />)} />
        <Route path="/entrepreneur/club/:clubId/edit-subscriptions" element={pr(['entrepreneur'], <PlansRedirect tab="plans" />)} />
        <Route path="/entrepreneur/club/:clubId/subscription-boxes" element={pr(['entrepreneur'], <PlansRedirect tab="boxes" />)} />
        <Route path="/entrepreneur/club/:clubId/subscription-boxes/:subscriptionTypeId" element={pr(['entrepreneur'], <PlansRedirect tab="boxes" />)} />

        <Route path="/entrepreneur/club/:clubId/customers" element={pr(['entrepreneur'], <CustomersPage />)} />
        <Route path="/entrepreneur/club/:clubId/active-subscriptions" element={pr(['entrepreneur'], <CustomersRedirect tab="subscriptions" />)} />
        <Route path="/entrepreneur/club/:clubId/manage-customers" element={pr(['entrepreneur'], <CustomersRedirect tab="directory" />)} />
        <Route path="/entrepreneur/club/:clubId/customer-history" element={pr(['entrepreneur'], <CustomersRedirect tab="directory" />)} />
        <Route path="/entrepreneur/club/:clubId/customer-history/:customerId" element={pr(['entrepreneur'], <CustomersRedirect tab="directory" />)} />
        <Route path="/entrepreneur/club/:clubId/subscription/:subscriptionId" element={pr(['entrepreneur'], <SubscriptionDetailForEntrepreneurPage />)} />

        <Route path="/entrepreneur/club/:clubId/shipments" element={pr(['entrepreneur'], <ShipmentsPage />)} />
        <Route path="/entrepreneur/club/:clubId/assign-deliveries" element={pr(['entrepreneur'], <ShipmentsRedirect search="?tab=assign" />)} />
        <Route path="/entrepreneur/club/:clubId/view-deliveries" element={pr(['entrepreneur'], <ShipmentsRedirect search="?tab=list&view=recent" />)} />
        <Route path="/entrepreneur/club/:clubId/delivery-history" element={pr(['entrepreneur'], <ShipmentsRedirect search="?tab=list&view=history" />)} />
        <Route path="/entrepreneur/club/:clubId/manage-riders" element={pr(['entrepreneur'], <ShipmentsRedirect search="?riders=1" />)} />

        <Route path="/entrepreneur/club/:clubId/inventory" element={pr(['entrepreneur'], <InventoryPage />)} />
        <Route path="/entrepreneur/club/:clubId/inventory/stock" element={pr(['entrepreneur'], <ClubRedirect to="inventory" search="?tab=stock" />)} />
        <Route path="/entrepreneur/club/:clubId/inventory/proveedores" element={pr(['entrepreneur'], <ClubRedirect to="inventory" search="?tab=suppliers" />)} />
        <Route path="/entrepreneur/club/:clubId/inventory/pedidos" element={pr(['entrepreneur'], <ClubRedirect to="inventory" search="?tab=orders" />)} />
        <Route path="/entrepreneur/club/:clubId/inventory/categorias" element={pr(['entrepreneur'], <ClubRedirect to="inventory" search="?tab=categories" />)} />

        <Route path="/entrepreneur/club/:clubId/finance" element={pr(['entrepreneur'], <FinancePage />)} />
        <Route path="/entrepreneur/club/:clubId/finance/movimientos" element={pr(['entrepreneur'], <ClubRedirect to="finance" search="?tab=movements" />)} />
        <Route path="/entrepreneur/club/:clubId/finance/rentabilidad" element={pr(['entrepreneur'], <ClubRedirect to="finance" search="?tab=profitability" />)} />

        <Route path="/entrepreneur/club/:clubId/analytics" element={pr(['entrepreneur'], <AnalyticsPage />)} />
        <Route path="/entrepreneur/club/:clubId/stats" element={pr(['entrepreneur'], <ClubRedirect to="analytics" search="?group=stats" />)} />
        <Route path="/entrepreneur/club/:clubId/sales-reports" element={pr(['entrepreneur'], <ClubRedirect to="analytics" search="?group=sales" />)} />
        <Route path="/entrepreneur/club/:clubId/feedback-trends" element={pr(['entrepreneur'], <ClubRedirect to="analytics" search="?group=feedback" />)} />

        <Route path="/entrepreneur/club/:clubId/marketing" element={pr(['entrepreneur'], <MarketingPage />)} />
        <Route path="/entrepreneur/club/:clubId/administrar-promociones" element={pr(['entrepreneur'], <ClubRedirect to="marketing" search="?group=promotions" />)} />
        <Route path="/entrepreneur/club/:clubId/enviar-newsletters" element={pr(['entrepreneur'], <ClubRedirect to="marketing" search="?group=newsletters" />)} />

        <Route path="/entrepreneur/club/:clubId/community" element={pr(['entrepreneur'], <CommunityPage />)} />
        <Route path="/entrepreneur/club/:clubId/moderate-reviews" element={pr(['entrepreneur'], <ClubRedirect to="community" search="?group=reviews" />)} />
        <Route path="/entrepreneur/club/:clubId/customer-support" element={pr(['entrepreneur'], <ClubRedirect to="community" search="?group=support" />)} />

        <Route path="/entrepreneur/club/:clubId/settings" element={pr(['entrepreneur'], <SettingsPage />)} />
        <Route path="/entrepreneur/club/:clubId/general-settings" element={pr(['entrepreneur'], <ClubRedirect to="settings" search="?tab=general" />)} />
        <Route path="/entrepreneur/club/:clubId/edit-legal-info" element={pr(['entrepreneur'], <ClubRedirect to="settings" search="?tab=legal" />)} />
        <Route path="/entrepreneur/club/:clubId/edit-legal-info/:section" element={pr(['entrepreneur'], <LegalSectionRedirect />)} />
        <Route path="/entrepreneur/club/:clubId/legal-compliance" element={pr(['entrepreneur'], <ClubRedirect to="settings" search="?tab=compliance" />)} />
        <Route path="/entrepreneur/club/:clubId/manage-users-roles" element={pr(['entrepreneur'], <ClubRedirect to="settings" search="?tab=team" />)} />

        <Route path="/admin/content" element={pr(['admin'], <AdminSiteContentPage />)} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={pr(['admin'], <AdminDashboardPage />)} />
        <Route path="/admin/inbox" element={pr(['admin'], <AdminInboxPage />)} />
        <Route path="/admin/clubs" element={pr(['admin'], <AdminClubsPage />)} />
        <Route path="/admin/licenses" element={pr(['admin'], <AdminLicensesPage />)} />
        <Route path="/admin/users" element={pr(['admin'], <AdminUsersPage />)} />
        <Route path="/admin/users/customer/:id" element={pr(['admin'], <AdminCustomerDetailPage />)} />
        <Route path="/admin/payments" element={pr(['admin'], <AdminPaymentsPage />)} />
        <Route path="/admin/reviews" element={pr(['admin'], <AdminReviewsPage />)} />
        <Route path="/admin/rules" element={pr(['admin'], <AdminRulesPage />)} />
        <Route path="/admin/admins" element={pr(['admin'], <AdminAdminsPage />)} />
        <Route path="/admin/catalogs" element={pr(['admin'], <AdminCatalogsPage />)} />
        <Route path="/admin/audit" element={pr(['admin'], <AdminAuditPage />)} />
        <Route path="/admin/profile" element={pr(['admin'], <AdminProfilePage />)} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );

  const skipLink = (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-aurora-terracotta focus:text-white focus:px-4 focus:py-2 focus:rounded-lg"
    >
      Saltar al contenido
    </a>
  );

    if (isPanel) {
    return (
      <>
        {skipLink}
        <PendingTermsGate />
        <EntrepreneurLayout onLogout={logout}>{routes}</EntrepreneurLayout>
        <FloatingButtons panel />
      </>
    );
  }

  if (isAdminPanel) {
    return (
      <>
        {skipLink}
        <AdminLayout onLogout={logout}>{routes}</AdminLayout>
      </>
    );
  }

  if (isNativeApp()) {
    return (
      <NativeShell isAuthenticated={isAuthenticated} userRole={userRole}>
        <PendingTermsGate />
        {routes}
      </NativeShell>
    );
  }

  return (
    <>
      {skipLink}
      <PendingTermsGate />
      <Navbar userRole={userRole} isAuthenticated={isAuthenticated} onLogout={logout} />
      <main id="main-content" className="min-h-[calc(100vh-100px)]">
        {routes}
      </main>
      <Footer />
      <FloatingButtons />
    </>
  );
};

const App: React.FC = () => (
  <Router>
    <AuthProvider>
      <AppContent />
    </AuthProvider>
    <Toaster
      position={isNativeApp() ? 'top-center' : 'top-right'}
      containerStyle={isNativeApp() ? { top: 'calc(var(--safe-area-inset-top, 0px) + 64px)' } : undefined}
      toastOptions={{
        duration: 4000,
        style: {
          background: '#1B2A4A',
          color: '#FDF8F0',
          fontWeight: 500,
          borderRadius: '12px',
          padding: '12px 16px',
        },
        success: { iconTheme: { primary: '#C9762E', secondary: '#FDF8F0' } },
        error: { iconTheme: { primary: '#DC2626', secondary: '#FDF8F0' } },
      }}
    />
  </Router>
);

export default App;