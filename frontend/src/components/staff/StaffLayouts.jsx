import {
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  FileText,
  LayoutGrid,
  Timer,
  UserRound,
  Users,
} from "lucide-react";
import { PortalShell, RoleGate } from "@/components/portal/PortalShell";
import { StaffPortalProvider, useStaffPortal } from "@/components/staff/StaffPortalContext";

// Each staff role has its own navigation; actions inside pages are limited by PERMISSIONS.
const ADMIN_LINKS = [
  { label: "Overview", to: "/department-admin/dashboard", icon: LayoutGrid },
  { label: "Grievances", to: "/department-admin/grievances", icon: FileText },
  { label: "Assignments", to: "/department-admin/assignments", icon: Users },
  { label: "Departments", to: "/department-admin/departments", icon: Building2 },
  { label: "SLA Monitoring", to: "/department-admin/sla", icon: Timer },
  { label: "Reports", to: "/department-admin/reports", icon: BarChart3 },
  { label: "Notifications", to: "/department-admin/notifications", icon: Bell },
  { label: "Profile", to: "/department-admin/profile", icon: UserRound },
];

const OFFICER_LINKS = [
  { label: "Overview", to: "/officer/dashboard", icon: LayoutGrid },
  { label: "Assigned Grievances", to: "/officer/grievances", icon: FileText },
  { label: "Assignments", to: "/officer/assignments", icon: Users },
  { label: "Evidence Verification", to: "/officer/verification", icon: ClipboardCheck },
  { label: "Reports", to: "/officer/reports", icon: BarChart3 },
  { label: "Notifications", to: "/officer/notifications", icon: Bell },
  { label: "Profile", to: "/officer/profile", icon: UserRound },
];

function StaffLayout({ role, label, links, notificationsTo }) {
  return (
    <RoleGate role={role}>
      <StaffPortalProvider>
        <StaffShell label={label} links={links} notificationsTo={notificationsTo} />
      </StaffPortalProvider>
    </RoleGate>
  );
}

function StaffShell({ label, links, notificationsTo }) {
  const { unreadCount, apiError } = useStaffPortal();
  return (
    <PortalShell
      portalLabel={label}
      links={links}
      notificationsTo={notificationsTo}
      unreadCount={unreadCount}
      apiError={apiError}
    />
  );
}

export const AdminLayout = () => (
  <StaffLayout
    role="department_admin"
    label="Department Admin"
    links={ADMIN_LINKS}
    notificationsTo="/department-admin/notifications"
  />
);
export const OfficerLayout = () => (
  <StaffLayout
    role="officer"
    label="Department Officer"
    links={OFFICER_LINKS}
    notificationsTo="/officer/notifications"
  />
);
