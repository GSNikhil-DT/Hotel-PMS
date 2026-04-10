import { getPmsRepository } from "@/lib/pms";

import { NotificationBellClient } from "./notification-bell-client";

export async function NotificationBell() {
  const repo = getPmsRepository();
  const { alerts } = await repo.getDashboardSnapshot();
  const activeAlerts = alerts.filter((a) => a !== "All operations are stable.");
  return <NotificationBellClient alerts={activeAlerts} />;
}
