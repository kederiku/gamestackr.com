import { CheckCircle2, Info, XCircle } from "lucide-react-native";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ANIMATION_DURATIONS } from "@/lib/theme";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { useColors } from "@/lib/useThemeSync";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  show: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_DURATION_MS = 2500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  // Map<id, timer> : permet de clear le setTimeout d'un toast si le provider
  // unmount avant les 2500ms (sinon : warning "set state on unmounted component"
  // + accumulation de timers si spam de toasts).
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const reduceMotion = useReduceMotionEnabled();

  const variantConfig: Record<ToastVariant, { icon: typeof CheckCircle2; color: string }> = {
    success: { icon: CheckCircle2, color: colors.success },
    error: { icon: XCircle, color: colors.danger },
    info: { icon: Info, color: colors.accentTo },
  };

  const show = useCallback((message: string, variant: ToastVariant = "info") => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, message, variant }]);
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      timersRef.current.delete(id);
    }, TOAST_DURATION_MS);
    timersRef.current.set(id, timer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: insets.bottom + 16,
          alignItems: "center",
          gap: 8,
        }}
      >
        {toasts.map((t) => {
          const { icon: Icon, color } = variantConfig[t.variant];
          return (
            <Animated.View
              key={t.id}
              entering={reduceMotion ? undefined : FadeInDown.duration(ANIMATION_DURATIONS.fast)}
              exiting={reduceMotion ? undefined : FadeOutDown.duration(ANIMATION_DURATIONS.fast)}
              className="flex-row items-center gap-2 rounded-xl border border-bg-divider bg-bg-elevated px-4 py-3 shadow-lg"
              style={{ maxWidth: "90%" }}
            >
              <Icon size={18} color={color} strokeWidth={2.5} />
              <Text className="font-medium text-sm text-text" numberOfLines={2}>
                {t.message}
              </Text>
            </Animated.View>
          );
        })}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}
