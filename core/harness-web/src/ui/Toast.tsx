import { Check, CircleAlert, Info, X } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { cx } from "./cx";

export type ToastKind = "info" | "success" | "error";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastApi {
  show: (kind: ToastKind, message: string) => void;
}

const ToastContext = createContext<ToastApi>({ show: () => {} });

const LIFETIME_MS = 6000;
const MAX_VISIBLE = 3;

export const useToast = (): ToastApi => useContext(ToastContext);

const icons = {
  info: { Icon: Info, color: "text-ink" },
  success: { Icon: Check, color: "text-accent" },
  error: { Icon: CircleAlert, color: "text-danger" },
};

/** Short messages that appear in a corner and go away on their own. Wrap the app once; call `useToast().show(...)`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextId.current++;
      setItems((current) => [...current, { id, kind, message }].slice(-MAX_VISIBLE));
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), LIFETIME_MS),
      );
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
    };
  }, []);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-stretch gap-2 sm:left-auto sm:w-[22rem]"
      >
        {items.map((item) => {
          const { Icon, color } = icons[item.kind];
          return (
            <div
              key={item.id}
              role={item.kind === "error" ? "alert" : "status"}
              className="pointer-events-auto flex items-center gap-2.5 rounded-md border-2 border-edge bg-card px-3.5 py-3 text-small text-ink shadow-[0_4px_0_var(--edge)] motion-safe:animate-toast-in"
            >
              <Icon aria-hidden="true" className={cx("size-5 shrink-0", color)} />
              <span className="min-w-0 flex-1">{item.message}</span>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={() => dismiss(item.id)}
                className="shrink-0 rounded-sm p-0.5 text-ink-muted hover:text-ink"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
