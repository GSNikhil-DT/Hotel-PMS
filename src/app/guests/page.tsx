import { AppShell } from "@/components/layout/app-shell";
import { GuestCrmBoard } from "@/components/guests/guest-crm-board";
import { flagGuestAction, mergeGuestsAction, updateGuestAction } from "@/app/actions/pms-actions";
import { getPmsRepository } from "@/lib/pms";

export const dynamic = "force-dynamic";

export default async function GuestsPage() {
  const repo = getPmsRepository();
  const profiles = await repo.listGuestProfiles();

  return (
    <AppShell title="Guest CRM" description="Guest profiles linked with reservation history.">
      <GuestCrmBoard
        profiles={profiles}
        updateGuestAction={updateGuestAction}
        flagGuestAction={flagGuestAction}
        mergeGuestsAction={mergeGuestsAction}
      />
    </AppShell>
  );
}
