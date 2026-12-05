"use client";

import { ResponsiveToaster as Toaster } from "@a2zb/react";

// this app's toaster settings on top of @a2zb/react's ResponsiveToaster
export function ResponsiveToaster() {
  return (
    <Toaster
      position="top-center"
      smallScreenPosition="top-center"
      closeButton
      richColors
      invert={false}
      toastOptions={{
        classNames: {
          toast: "rounded-xl shadow-[var(--panel-shadow)]",
          title: "text-sm font-semibold",
          description: "text-sm opacity-70",
        },
      }}
    />
  );
}
