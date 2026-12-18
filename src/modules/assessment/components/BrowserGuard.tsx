"use client";

import { useEffect, useRef } from "react";
import type { SignalType } from "@/generated/prisma/client";

export interface BrowserGuardProps {
  active: boolean;
  onIncident: (signalType: SignalType) => void;
}

export function BrowserGuard({ active, onIncident }: BrowserGuardProps) {
  const onIncidentRef = useRef(onIncident);
  const wasFullscreen = useRef(false);
  useEffect(() => {
    onIncidentRef.current = onIncident;
  }, [onIncident]);

  useEffect(() => {
    if (!active) return;
    wasFullscreen.current = Boolean(document.fullscreenElement);

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        onIncidentRef.current("HIDDEN");
      }
    };

    const handleBlur = () => {
      onIncidentRef.current("FOCUS_LOSS");
    };

    const handleFullscreen = () => {
      const isFullscreen = Boolean(document.fullscreenElement);
      if (wasFullscreen.current && !isFullscreen) {
        onIncidentRef.current("FULLSCREEN_EXIT");
      }
      wasFullscreen.current = isFullscreen;
    };

    const handlePageHide = () => {
      onIncidentRef.current("PAGE_HIDE");
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("fullscreenchange", handleFullscreen);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("fullscreenchange", handleFullscreen);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [active]);

  return null;
}
