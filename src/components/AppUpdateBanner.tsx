import { useCallback, useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { RefreshCw, Sparkles, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  APP_VERSION,
  clearSiteCacheAndReload,
  fetchRemoteAppVersion,
  getStoredAppVersion,
  isAuthLoopDetected,
  markCurrentAppVersionApplied,
} from "@/lib/appVersion";

export function AppUpdateBanner() {
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [authLoop, setAuthLoop] = useState(false);
  const [updating, setUpdating] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const checkState = useCallback(async (forcePrompt = false) => {
    if (typeof window === "undefined") return;
    if (isAuthLoopDetected()) {
      setAuthLoop(true);
    }

    if (import.meta.env.DEV) {
      setUpdateVersion(null);
      setModalOpen(false);
      return;
    }

    const stored = getStoredAppVersion();
    const remote = await fetchRemoteAppVersion();
    if (!remote) return;
    const targetVersion = remote;
    const hasNewRemote = remote !== APP_VERSION;

    if (!hasNewRemote) {
      markCurrentAppVersionApplied(APP_VERSION);
    }

    if (hasNewRemote || !stored || stored !== targetVersion) {
      setUpdateVersion(targetVersion);
      if (hasNewRemote || forcePrompt) {
        let alreadyDismissed = false;
        try {
          alreadyDismissed =
            window.sessionStorage.getItem(`automate:update-dismissed:${targetVersion}`) === "1";
        } catch {}
        if (forcePrompt || !alreadyDismissed) {
          setModalOpen(true);
        }
      }
    } else {
      setUpdateVersion(null);
      setModalOpen(false);
    }
  }, []);

  useEffect(() => {
    void checkState();
  }, [checkState, pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Ensure no stale Service Worker can intercept /version.json
    try {
      if ("serviceWorker" in navigator && navigator.serviceWorker) {
        void navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())));
      }
    } catch {}

    // Clean up cache-busting query params (_v, _cb) from the address bar after a hard reload
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("_v") || url.searchParams.has("_cb")) {
        url.searchParams.delete("_v");
        url.searchParams.delete("_cb");
        const cleanSearch = url.searchParams.toString();
        const nextUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${url.hash}`;
        window.history.replaceState({}, "", nextUrl);
      }
    } catch {}

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void checkState();
      }
    };

    const onOnline = () => {
      void checkState();
    };

    const onPreloadError = (event: Event) => {
      event.preventDefault();
      void checkState(true);
    };

    const onAuthLoopEvent = () => {
      setAuthLoop(true);
      setUpdateVersion((prev) => prev || APP_VERSION);
      setModalOpen(true);
    };

    const interval = window.setInterval(() => {
      void checkState();
    }, 10_000);

    window.addEventListener("focus", onVisibilityOrFocus);
    window.addEventListener("pageshow", onVisibilityOrFocus);
    window.addEventListener("online", onOnline);
    window.addEventListener("vite:preloadError", onPreloadError);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("automate:auth-loop", onAuthLoopEvent);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onVisibilityOrFocus);
      window.removeEventListener("pageshow", onVisibilityOrFocus);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("vite:preloadError", onPreloadError);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("automate:auth-loop", onAuthLoopEvent);
    };
  }, [checkState]);

  if (!updateVersion && !authLoop) return null;

  const handleUpdate = async () => {
    setUpdating(true);
    await clearSiteCacheAndReload({
      targetVersion: updateVersion || APP_VERSION,
      clearAuth: authLoop || window.location.pathname.startsWith("/auth"),
    });
  };

  const handleDismissModal = () => {
    setModalOpen(false);
    if (updateVersion) {
      try {
        window.sessionStorage.setItem(`automate:update-dismissed:${updateVersion}`, "1");
      } catch {}
    }
  };

  return (
    <>
      <Dialog open={modalOpen} onOpenChange={(open) => (!open ? handleDismissModal() : setModalOpen(true))}>
        <DialogContent className="sm:max-w-md print:hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {authLoop ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              ) : (
                <Sparkles className="h-5 w-5 text-blue-600" />
              )}
              {authLoop ? "Sign-in session reset required" : "New update available"}
            </DialogTitle>
            <DialogDescription>
              {authLoop
                ? "A sign-in session loop was detected. Reloading will clear stale browser cache and session tokens."
                : `A new version with bug fixes (${updateVersion || APP_VERSION}) has been published. Please reload the page to get the latest fixes.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            {!authLoop ? (
              <Button type="button" variant="outline" onClick={handleDismissModal} disabled={updating}>
                Later
              </Button>
            ) : null}
            <Button type="button" onClick={() => void handleUpdate()} disabled={updating}>
              <RefreshCw className={`mr-1.5 h-4 w-4 ${updating ? "animate-spin" : ""}`} />
              {updating ? "Reloading…" : "Reload & Update Now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div
        role="region"
        aria-label="Application update notification"
        className="sticky top-0 z-[100] w-full border-b border-blue-700/30 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 px-4 py-2.5 text-white shadow-md print:hidden"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20">
              {authLoop ? (
                <AlertTriangle className="h-4 w-4 text-amber-200" />
              ) : (
                <Sparkles className="h-4 w-4 text-blue-100" />
              )}
            </span>
            <div>
              <span className="font-semibold">
                {authLoop
                  ? "Sign-in session loop detected — clean cache reset required"
                  : `Update available with bug fixes (${updateVersion || APP_VERSION})`}
              </span>
              <span className="hidden sm:inline text-blue-100 ml-2">
                {authLoop
                  ? "Click the button to clear stale browser cache & session tokens and reload cleanly."
                  : "Click update to clear cached site data and hard-reload into the latest clean state."}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              onClick={() => void handleUpdate()}
              disabled={updating}
              className="h-8 rounded-lg bg-white px-3.5 text-xs font-semibold text-blue-700 shadow-xs hover:bg-blue-50"
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${updating ? "animate-spin" : ""}`} />
              {updating
                ? "Clearing cache & reloading…"
                : authLoop
                  ? "Clear Cache & Fix Sign-In"
                  : "Update & Clear Cache"}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
