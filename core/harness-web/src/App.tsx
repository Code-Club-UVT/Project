import { BrowserRouter, Route, Routes } from "react-router-dom";
import { routerBasename } from "./apps/appUrl";
import { SessionWatcher } from "./auth/SessionWatcher";
import { config } from "./config";
import { CheckEmail } from "./pages/CheckEmail";
import { ConfirmEmail } from "./pages/ConfirmEmail";
import { ForgotPassword } from "./pages/ForgotPassword";
import { Login } from "./pages/Login";
import { NotFound } from "./pages/NotFound";
import { Register } from "./pages/Register";
import { ResetPassword } from "./pages/ResetPassword";
import { Styleguide } from "./pages/Styleguide";
import { PublicOnly } from "./routes/PublicOnly";
import { RootLayout } from "./routes/RootLayout";
import { ToastProvider } from "./ui/Toast";
import { AppRoute } from "./workspace/AppRoute";
import { HomeTab } from "./workspace/HomeTab";

/**
 * Who can see what:
 * - `/login`, `/register`, `/register/check-email`, `/forgot-password`: visitors only (a logged-in user is sent on).
 * - `/confirm-email`, `/reset-password`: opened from an email, for anyone.
 * - `/` and `/app/<slug>/...`: the landing page for visitors at `/`, the workspace for logged-in users, and a redirect
 *   to the login page (and back afterwards) for visitors on any other path.
 */
export function App() {
  return (
    <BrowserRouter basename={routerBasename(config.basePath)}>
      <ToastProvider>
        <SessionWatcher />
        <Routes>
          <Route path="/styleguide" element={<Styleguide />} />
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/register/check-email" element={<CheckEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Route>
          <Route path="/confirm-email" element={<ConfirmEmail />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/" element={<RootLayout />}>
            <Route index element={<HomeTab />} />
            <Route path="app/:slug/*" element={<AppRoute />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  );
}
