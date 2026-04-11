"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      closeButton
      duration={4500}
      gap={10}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "12px",
          "--width": "368px",
          "--font-size": "0.875rem",
          "--toast-shadow": "0 8px 32px -4px rgba(0,0,0,0.14), 0 2px 8px -2px rgba(0,0,0,0.08)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "!font-sans !border !border-border/50 !shadow-none !rounded-xl !py-3.5 !pl-4 !pr-3 !gap-3 !items-start",
          title: "!text-[0.8125rem] !font-semibold !leading-snug !tracking-tight",
          description: "!text-xs !leading-relaxed !text-muted-foreground",
          icon: "!mt-0.5 !shrink-0",
          closeButton:
            "!static !translate-x-0 !translate-y-0 !ml-auto !mt-0 !size-6 !rounded-md !border-0 !bg-transparent !p-0 !text-muted-foreground hover:!bg-muted hover:!text-foreground !transition-colors !duration-150 !self-start !shrink-0",
          success:
            "!bg-emerald-50/90 !border-emerald-200/80 [&>[data-icon]]:!text-emerald-600 dark:!bg-emerald-950/40 dark:!border-emerald-800/60 dark:[&>[data-icon]]:!text-emerald-400",
          error:
            "!bg-red-50/90 !border-red-200/80 [&>[data-icon]]:!text-red-600 dark:!bg-red-950/40 dark:!border-red-800/60 dark:[&>[data-icon]]:!text-red-400",
          warning:
            "!bg-amber-50/90 !border-amber-200/80 [&>[data-icon]]:!text-amber-600 dark:!bg-amber-950/40 dark:!border-amber-800/60",
          info:
            "!bg-blue-50/90 !border-blue-200/80 [&>[data-icon]]:!text-blue-600 dark:!bg-blue-950/40 dark:!border-blue-800/60",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
