import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { App } from "@capacitor/app";
import { Network } from "@capacitor/network";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { supabase } from "@/lib/supabase";
import {
  getApiBaseUrl,
  getCustomApiBaseUrl,
  isNativePlatform,
  setCustomApiBaseUrl,
  subscribeApiNetworkError,
} from "@/lib/mobile-config";

type MobileShellProps = {
  children: ReactNode;
};

export default function MobileShell({ children }: MobileShellProps) {
  const [isOffline, setIsOffline] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverInput, setServerInput] = useState(() => getCustomApiBaseUrl() || getApiBaseUrl());
  const [serverError, setServerError] = useState("");
  const [needsBackendHint, setNeedsBackendHint] = useState(false);

  const lastBackPressRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  function showToast(message: string, durationMs = 2400) {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage("");
      toastTimerRef.current = null;
    }, durationMs);
  }

  useEffect(() => {
    const native = isNativePlatform();

    if (native && !getApiBaseUrl()) {
      setNeedsBackendHint(true);
    }

    const unsubscribeErrors = subscribeApiNetworkError((info) => {
      if (native && !getApiBaseUrl()) {
        setNeedsBackendHint(true);
        showToast("Chưa cấu hình máy chủ Smart Lotus. Chạm 'Máy chủ' để nhập URL.", 3600);
      } else {
        showToast(info.message || "Không kết nối được tới máy chủ Smart Lotus.", 3200);
      }
    });

    if (!native) {
      const handleOnline = () => setIsOffline(false);
      const handleOffline = () => setIsOffline(true);
      setIsOffline(typeof navigator !== "undefined" ? !navigator.onLine : false);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      return () => {
        unsubscribeErrors();
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }

    // Native Android lifecycle setup
    void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
    void StatusBar.setBackgroundColor({ color: "#7c3aed" }).catch(() => undefined);
    void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
    void SplashScreen.hide().catch(() => undefined);

    let active = true;
    const handles: Array<{ remove: () => Promise<void> }> = [];

    void Network.getStatus()
      .then((status) => {
        if (active) setIsOffline(!status.connected);
      })
      .catch(() => undefined);

    void Network.addListener("networkStatusChange", (status) => {
      if (!active) return;
      setIsOffline(!status.connected);
      showToast(status.connected ? "Đã kết nối lại mạng." : "Mất kết nối Internet.");
    }).then((h) => handles.push(h));

    // Handle Android hardware back button
    void App.addListener("backButton", ({ canGoBack }) => {
      const openDialog = document.querySelector<HTMLElement>('[role="dialog"], .modal-backdrop, .sl-modal-overlay');
      if (openDialog) {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        const closeBtn = openDialog.querySelector<HTMLButtonElement>(
          'button[aria-label*="Đóng"], button[aria-label*="đóng"], .modal-close, .close-button',
        );
        if (closeBtn) {
          closeBtn.click();
          return;
        }
      }

      if (serverModalOpen) {
        setServerModalOpen(false);
        return;
      }

      if (canGoBack) {
        window.history.back();
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        void App.exitApp();
      } else {
        lastBackPressRef.current = now;
        showToast("Nhấn quay lại lần nữa để thoát Smart Lotus");
      }
    }).then((h) => handles.push(h));

    // Handle deep links: OAuth callback & classroom QR join URLs
    void App.addListener("appUrlOpen", ({ url }) => {
      if (!url) return;
      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get("code");
        const joinCode = parsed.searchParams.get("joinCode");

        if (code && parsed.pathname.includes("auth-callback")) {
          void supabase.auth
            .exchangeCodeForSession(code)
            .then(() => showToast("Đăng nhập thành công!"))
            .catch(() => showToast("Không thể hoàn tất đăng nhập từ liên kết."));
          return;
        }

        if (url.includes("access_token=") && url.includes("refresh_token=")) {
          const hash = parsed.hash.replace(/^#/, "");
          const hashParams = new URLSearchParams(hash);
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");
          if (accessToken && refreshToken) {
            void supabase.auth
              .setSession({ access_token: accessToken, refresh_token: refreshToken })
              .then(() => showToast("Đăng nhập thành công!"))
              .catch(() => showToast("Không thể khôi phục phiên đăng nhập."));
            return;
          }
        }

        if (joinCode) {
          const next = `${window.location.pathname}?joinCode=${encodeURIComponent(joinCode)}`;
          window.history.replaceState({}, document.title, next);
          window.dispatchEvent(new PopStateEvent("popstate"));
          showToast(`Đang mở lớp học với mã ${joinCode.toUpperCase()}...`);
        }
      } catch {
        // Ignore malformed deep links
      }
    }).then((h) => handles.push(h));

    return () => {
      active = false;
      unsubscribeErrors();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      for (const h of handles) {
        void h.remove().catch(() => undefined);
      }
    };
  }, [serverModalOpen]);

  function saveServerUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = serverInput.trim();
    if (!raw) {
      setCustomApiBaseUrl("");
      setServerError("");
      setServerModalOpen(false);
      showToast("Đã xóa URL máy chủ tùy chỉnh.");
      window.location.reload();
      return;
    }
    const normalized = setCustomApiBaseUrl(raw);
    if (!normalized) {
      setServerError("URL không hợp lệ. Ví dụ: https://api.smartlotus.vn hoặc http://192.168.1.100:3000");
      return;
    }
    setServerError("");
    setNeedsBackendHint(false);
    setServerModalOpen(false);
    window.location.reload();
  }

  return (
    <div className="mobile-shell">
      {isOffline && (
        <div className="mobile-offline-banner" role="status" aria-live="polite">
          <span>Đang ngoại tuyến — Một số chức năng cần kết nối Internet.</span>
        </div>
      )}

      {children}

      {needsBackendHint && !serverModalOpen && (
        <button
          type="button"
          className="mobile-server-chip"
          onClick={() => {
            setServerInput(getCustomApiBaseUrl() || getApiBaseUrl());
            setServerModalOpen(true);
          }}
          aria-label="Cấu hình địa chỉ máy chủ Smart Lotus"
        >
          ⚙ Máy chủ
        </button>
      )}

      {toastMessage && (
        <div className="mobile-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      {serverModalOpen && (
        <div className="mobile-modal-backdrop" role="dialog" aria-modal="true" aria-label="Cấu hình máy chủ">
          <div className="mobile-modal-card">
            <h3>Cấu hình máy chủ Smart Lotus</h3>
            <p>
              Nhập địa chỉ HTTPS của backend Next.js Smart Lotus (hoặc IP LAN/Emulator khi kiểm thử nội bộ).
            </p>
            <form onSubmit={saveServerUrl}>
              <label htmlFor="sl-server-url">URL máy chủ Backend</label>
              <input
                id="sl-server-url"
                type="url"
                inputMode="url"
                placeholder="https://api.smartlotus.vn"
                value={serverInput}
                onChange={(e) => setServerInput(e.target.value)}
              />
              {serverError && <div className="mobile-modal-error">{serverError}</div>}
              <div className="mobile-modal-hint">
                Emulator: <code>http://10.0.2.2:3000</code> · Production: <code>https://ten-mien-cua-ban</code>
              </div>
              <div className="mobile-modal-actions">
                <button
                  type="button"
                  className="mobile-btn-secondary"
                  onClick={() => setServerModalOpen(false)}
                >
                  Đóng
                </button>
                <button type="submit" className="mobile-btn-primary">
                  Lưu &amp; Tải lại
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

