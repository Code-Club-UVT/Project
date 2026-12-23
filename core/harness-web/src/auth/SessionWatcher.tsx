import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useToast } from "../ui/Toast";
import { isLoggingOut } from "./useAuth";
import { useSession } from "./useSession";

/** Tells the user when their session ended without them asking for it (for example when it could not be renewed). */
export function SessionWatcher() {
  const { t } = useTranslation();
  const toast = useToast();
  const { status } = useSession();
  const previous = useRef(status);

  useEffect(() => {
    if (previous.current === "authenticated" && status === "anonymous" && !isLoggingOut()) {
      toast.show("error", t("workspace.sessionEnded"));
    }
    previous.current = status;
  }, [status, toast, t]);

  return null;
}
