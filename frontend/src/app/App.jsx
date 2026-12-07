import { lazy, Suspense } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { CircleCheck, CircleX, Info, Loader2, TriangleAlert } from "lucide-react";
import { Toaster } from "sonner";
import { queryClient } from "../lib/queryClient";
import AppShell from "../components/layout/AppShell";
import ConfirmHost from "../components/ui/ConfirmHost";
import AuthProvider from "../features/auth/AuthProvider";
import ProtectedRoute from "../features/auth/ProtectedRoute";
import LandingPage from "../features/landing/LandingPage";
import NotFoundPage from "../features/system/NotFoundPage";

// Everything except the landing page loads on demand, keeping the first load small.
const SearchPage = lazy(() => import("../features/search/SearchPage"));
const RepositoryPage = lazy(() => import("../features/repository/RepositoryPage"));
const ComparePage = lazy(() => import("../features/compare/ComparePage"));
const LoginPage = lazy(() => import("../features/auth/LoginPage"));
const SignupPage = lazy(() => import("../features/auth/SignupPage"));
const ForgotPasswordPage = lazy(() => import("../features/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("../features/auth/ResetPasswordPage"));
const DashboardPage = lazy(() => import("../features/dashboard/DashboardPage"));
const BookmarksPage = lazy(() => import("../features/bookmarks/BookmarksPage"));
const CollectionsPage = lazy(() => import("../features/collections/CollectionsPage"));
const CollectionDetailPage = lazy(() => import("../features/collections/CollectionDetailPage"));
const HistoryPage = lazy(() => import("../features/history/HistoryPage"));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage"));
const ExplorePage = lazy(() => import("../features/explore/ExplorePage"));
const ContributePage = lazy(() => import("../features/contribute/ContributePage"));
const TopicsPage = lazy(() => import("../features/topics/TopicsPage"));
const OwnerPage = lazy(() => import("../features/owner/OwnerPage"));
const AboutPage = lazy(() => import("../features/pages/AboutPage"));
const FaqPage = lazy(() => import("../features/pages/FaqPage"));
const PrivacyPage = lazy(() => import("../features/pages/PrivacyPage"));
const TermsPage = lazy(() => import("../features/pages/TermsPage"));
const ShortcutsPage = lazy(() => import("../features/pages/ShortcutsPage"));
const FollowingPage = lazy(() => import("../features/following/FollowingPage"));
const PublicCollectionPage = lazy(() => import("../features/collections/PublicCollectionPage"));

function PageLoader() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center text-muted" role="status">
      <Loader2 aria-hidden className="size-5 animate-spin" /><span className="sr-only">Loading…</span>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/repo/:owner/:name" element={<RepositoryPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/contribute" element={<ContributePage />} />
                <Route path="/topics" element={<TopicsPage />} />
                <Route path="/u/:login" element={<OwnerPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/shortcuts" element={<ShortcutsPage />} />
                <Route path="/c/:slug" element={<PublicCollectionPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route element={<ProtectedRoute />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/bookmarks" element={<BookmarksPage />} />
                  <Route path="/collections" element={<CollectionsPage />} />
                  <Route path="/collections/:id" element={<CollectionDetailPage />} />
                  <Route path="/history" element={<HistoryPage />} />
                  <Route path="/following" element={<FollowingPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster
          className="app-toaster"
          position="bottom-right"
          offset={{ bottom: "5.5rem", right: "1.5rem" }}
          closeButton
          icons={{
            success: <CircleCheck aria-hidden className="size-5" />,
            error: <CircleX aria-hidden className="size-5" />,
            warning: <TriangleAlert aria-hidden className="size-5" />,
            info: <Info aria-hidden className="size-5" />,
          }}
        />
        <ConfirmHost />
      </AuthProvider>
    </QueryClientProvider>
  );
}
