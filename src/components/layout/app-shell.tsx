import type { ReactNode } from "react";

import { AppSideNav } from "@/components/layout/app-side-nav";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ResizableSidebarLayout } from "@/components/layout/resizable-sidebar-layout";

type AppShellProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

export function AppShell({ title, description, children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <ResizableSidebarLayout
        sidebar={<AppSideNav />}
        main={<MainFrame title={title} description={description}>{children}</MainFrame>}
      />
    </div>
  );
}

function MainFrame({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header className="border-b border-border/70 px-3 py-3 md:px-4 md:py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Hotel Operations
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
            {description ? (
              <p className="mt-2 max-w-3xl text-sm text-muted-foreground md:text-base">{description}</p>
            ) : null}
          </div>
          <NotificationBell />
        </div>
      </header>
      <main className="flex-1 px-3 py-3 md:px-4 md:py-4">{children}</main>
    </div>
  );
}
