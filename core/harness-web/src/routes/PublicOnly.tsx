import { Navigate, Outlet, useSearchParams } from "react-router-dom";
import { useSession } from "../auth/useSession";
import { SplashScreen } from "../layout/SplashScreen";
import { safeNext } from "../lib/safeNext";

/** Pages for visitors only (login, register, ...): someone who is already logged in goes on to where they were heading. */
export function PublicOnly() {
  const { status } = useSession();
  const [params] = useSearchParams();
  if (status === "loading") return <SplashScreen />;
  if (status === "authenticated") return <Navigate to={safeNext(params.get("next"))} replace />;
  return <Outlet />;
}
