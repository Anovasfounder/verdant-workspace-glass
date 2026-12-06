"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = (props: ToasterProps) => {
  return (
    <Sonner
      style={{
        "--normal-bg": "var(--glass-strong)",
        "--normal-text": "var(--foreground)",
        "--normal-border": "var(--border)",
        "--border-radius": "var(--radius)",
      } as React.CSSProperties}
      toastOptions={{
        classNames: {
          toast: "shadow-[var(--shadow-glass)]! backdrop-blur-xl",
          title: "type-callout font-semibold!",
          description: "type-subhead text-muted-foreground!",
          closeButton: "bg-[var(--glass-strong)]! text-foreground! border-border! backdrop-blur-xl hover:bg-muted! hover:text-foreground!",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
