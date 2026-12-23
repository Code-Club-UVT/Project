import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authApi } from "../api/auth";
import { tokenStore } from "./tokenStore";

export function useRegister() {
  return useMutation({ mutationFn: authApi.register });
}

export function useLogin() {
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (session) => tokenStore.setSession(session),
  });
}

/** True while the user's own log-out is running, so the "your session ended" message is not shown for it. */
let loggingOut = false;
export const isLoggingOut = () => loggingOut;

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      loggingOut = true;
      return authApi.logout();
    },
    // Even if the call failed (offline, ...) the user wants out: forget the token and everything fetched with it.
    onSettled: () => {
      tokenStore.clear();
      queryClient.clear();
      // Keep the flag up until the watcher has seen the change (React renders after the store notifies).
      setTimeout(() => {
        loggingOut = false;
      }, 1000);
    },
  });
}

export function useConfirmEmail() {
  return useMutation({ mutationFn: authApi.confirmEmail });
}

export function useResendConfirmation() {
  return useMutation({ mutationFn: authApi.resendConfirmation });
}

export function useForgotPassword() {
  return useMutation({ mutationFn: authApi.forgotPassword });
}

export function useResetPassword() {
  return useMutation({ mutationFn: authApi.resetPassword });
}
