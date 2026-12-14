import { Bell, FileText, LayoutGrid, PlusSquare, UserRound } from "lucide-react";
import { PortalShell, RoleGate } from "@/components/portal/PortalShell";
import { CitizenPortalProvider, useCitizenPortal } from "@/components/portal/CitizenPortalContext";

const CITIZEN_LINKS = [
  { label: "Overview", to: "/citizen/dashboard", icon: LayoutGrid },
  { label: "Report an Issue", to: "/citizen/report", icon: PlusSquare },
  { label: "My Grievances", to: "/citizen/grievances", icon: FileText },
  { label: "Notifications", to: "/citizen/notifications", icon: Bell },
  { label: "Profile and Settings", to: "/citizen/profile", icon: UserRound },
];

// Layout for every /citizen page: demo role guard, shared shell and in-memory portal data.
export function CitizenLayout() {
  return (
    <RoleGate role="citizen">
      <CitizenPortalProvider>
        <CitizenShell />
      </CitizenPortalProvider>
    </RoleGate>
  );
}

function CitizenShell() {
  const { unreadCount, apiError } = useCitizenPortal();
  return (
    <PortalShell
      portalLabel="Citizen portal"
      links={CITIZEN_LINKS}
      notificationsTo="/citizen/notifications"
      unreadCount={unreadCount}
      apiError={apiError}
    />
  );
}
