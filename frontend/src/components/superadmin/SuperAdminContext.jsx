import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { apiGet, apiRequest } from "@/lib/api";
import {
  AUDIT_LOGS,
  ESCALATION_SETTINGS,
  PLATFORM_SETTINGS,
  SA_DEPARTMENTS,
  SA_USERS,
  SERVICE_AREAS,
  SLA_RULES,
} from "@/data/superAdmin";

const SuperAdminContext = createContext(null);

// Platform configuration is loaded from the API for authenticated Super Admins; changes are audited.
export function SuperAdminProvider({ children }) {
  const { user } = useAuth();
  const [users, setUsers] = useState(SA_USERS);
  const [departments, setDepartments] = useState(SA_DEPARTMENTS);
  const [areas, setAreas] = useState(SERVICE_AREAS);
  const [slaRules, setSlaRules] = useState(SLA_RULES);
  const [escalation, setEscalation] = useState(ESCALATION_SETTINGS);
  const [settings, setSettings] = useState(PLATFORM_SETTINGS);
  const [audit, setAudit] = useState(AUDIT_LOGS);
  const [analytics, setAnalytics] = useState(null);
  const [apiError, setApiError] = useState("");

  useEffect(() => {
    if (!user?.tokens?.access || user.role !== "super_admin") return undefined;
    let active = true;
    apiGet("/audit-logs/")
      .then((rows) => {
        if (active && rows.length) {
          setAudit(
            rows.map((row) => ({
              id: row.id,
              date: row.created_at,
              actor: row.actor,
              type: row.action,
              target: `${row.entity_type} #${row.entity_id}`,
              note: row.after_data ? JSON.stringify(row.after_data) : row.action,
            })),
          );
        }
      })
      .catch((error) => active && setApiError(error?.message || "Could not load audit logs."));
    return () => {
      active = false;
    };
  }, [user?.tokens?.access, user?.role]);

  useEffect(() => {
    if (!user?.tokens?.access || user.role !== "super_admin") return undefined;
    let active = true;
    apiGet("/admin/analytics/")
      .then((data) => {
        if (active) {
          setAnalytics(data);
          setApiError("");
        }
      })
      .catch((error) => active && setApiError(error?.message || "Could not load analytics."));
    return () => {
      active = false;
    };
  }, [user?.tokens?.access, user?.role]);

  useEffect(() => {
    if (!user?.tokens?.access || user.role !== "super_admin") return undefined;
    let active = true;
    apiGet("/admin/users/")
      .then((rows) => {
        if (active && Array.isArray(rows)) setUsers(rows);
      })
      .catch((error) => active && setApiError(error?.message || "Could not load staff accounts."));
    return () => {
      active = false;
    };
  }, [user?.tokens?.access, user?.role]);

  useEffect(() => {
    if (!user?.tokens?.access || user.role !== "super_admin") return undefined;
    let active = true;
    apiGet("/admin/categories/")
      .then((rows) => {
        if (active) {
          setSettings((current) => ({
            ...current,
            categories: rows.map((row) => ({
              slug: row.slug,
              name: row.name,
              active: row.is_active,
              description: row.description || "",
            })),
          }));
        }
      })
      .catch((error) => active && setApiError(error?.message || "Could not load categories."));
    return () => {
      active = false;
    };
  }, [user?.tokens?.access, user?.role]);

  useEffect(() => {
    if (!user?.tokens?.access || user.role !== "super_admin") return undefined;
    let active = true;
    Promise.all([apiGet("/admin/departments/"), apiGet("/admin/service-areas/")])
      .then(([departmentRows, areaRows]) => {
        if (!active) return;
        setDepartments(
          departmentRows.map((row) => ({
            id: row.code.toLowerCase(),
            backendId: row.id,
            name: row.name,
            code: row.code,
            description: row.description || "",
            head: row.description || "",
            adminId: null,
            active: row.is_active,
            slaHours: 72,
            createdOn: row.created_at?.slice(0, 10),
          })),
        );
        setAreas(
          areaRows.map((row) => ({
            id: String(row.id),
            backendId: row.id,
            name: row.locality,
            city: row.city || "",
            ward: row.ward_name || row.ward_code || "",
            zone: row.zone || "",
            active: row.is_active,
          })),
        );
      })
      .catch(
        (error) =>
          active && setApiError(error?.message || "Could not load departments and service areas."),
      );
    return () => {
      active = false;
    };
  }, [user?.tokens?.access, user?.role]);

  useEffect(() => {
    if (!user?.tokens?.access || user.role !== "super_admin") return undefined;
    let active = true;
    apiGet("/admin/settings/")
      .then((data) => {
        if (active && data.settings) setSettings((current) => ({ ...current, ...data.settings }));
      })
      .catch(
        (error) => active && setApiError(error?.message || "Could not load platform settings."),
      );
    return () => {
      active = false;
    };
  }, [user?.tokens?.access, user?.role]);

  useEffect(() => {
    if (!user?.tokens?.access || user.role !== "super_admin") return undefined;
    let active = true;
    apiGet("/admin/sla/")
      .then((data) => {
        if (active && data.rules?.length) {
          setSlaRules(data.rules);
          setEscalation(data.escalation);
        }
      })
      .catch((error) => active && setApiError(error?.message || "Could not load SLA settings."));
    return () => {
      active = false;
    };
  }, [user?.tokens?.access, user?.role]);

  const now = () => new Date().toISOString().slice(0, 19);
  const record = (type, target, note) =>
    setAudit((list) => [
      { id: `l${Date.now()}${list.length}`, date: now(), actor: user.name, type, target, note },
      ...list,
    ]);
  const replace = (setter, id, change) =>
    setter((list) => list.map((item) => (item.id === id ? { ...item, ...change } : item)));

  // POST /api/admin/users/  (staff only — citizens self-register on the public site)
  async function createStaff(form) {
    if (user?.tokens?.access && user.role === "super_admin") {
      const result = await apiRequest("/admin/users/", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          role: form.role,
          password: form.password,
          department_ids: form.department ? [Number(form.department)] : [],
        }),
      });
      setUsers((list) => [...list, result]);
      record("user_created", form.name, `Staff account created as ${form.role.replace("_", " ")}.`);
      return String(result.id);
    }
    const id = `u${Date.now()}`;
    setUsers((list) => [
      ...list,
      { id, ...form, status: "active", createdOn: now().slice(0, 10), lastActive: null },
    ]);
    record("user_created", form.name, `Staff account created as ${form.role.replace("_", " ")}.`);
    return id;
  }
  // PATCH /api/admin/users/:id/
  async function updateUser(before, form) {
    if (
      user?.tokens?.access &&
      user.role === "super_admin" &&
      Number.isInteger(Number(before.id))
    ) {
      const result = await apiRequest(`/admin/users/${before.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          role: form.role,
          department_ids: form.department ? [Number(form.department)] : form.departmentIds,
        }),
      });
      setUsers((list) =>
        list.map((item) => (String(item.id) === String(before.id) ? result : item)),
      );
      record("user_updated", form.name, "Account details edited.");
      return;
    }
    replace(setUsers, before.id, form);
    if (before.role !== form.role)
      record("role_changed", form.name, `Role changed ${before.role} → ${form.role}.`);
    if (before.department !== form.department)
      record("department", form.name, `Assigned to department ${form.department}.`);
    if (before.name !== form.name || before.email !== form.email || before.phone !== form.phone)
      record("user_created", form.name, "Account details edited.");
  }
  // POST /api/admin/users/:id/activate|deactivate/
  async function setUserStatus(target, status) {
    if (
      user?.tokens?.access &&
      user.role === "super_admin" &&
      Number.isInteger(Number(target.id))
    ) {
      const result = await apiRequest(`/admin/users/${target.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: status === "active" }),
      });
      setUsers((list) =>
        list.map((item) => (String(item.id) === String(target.id) ? result : item)),
      );
      record(
        "account_status",
        target.name,
        `Account ${status === "active" ? "activated" : "deactivated"}.`,
      );
      return;
    }
    replace(setUsers, target.id, { status });
    record(
      "account_status",
      target.name,
      `Account ${status === "active" ? "activated" : "deactivated"}.`,
    );
  }

  // POST/PATCH /api/admin/departments/
  async function saveDepartment(form, existing) {
    if (user?.tokens?.access && user.role === "super_admin") {
      const payload = { name: form.name, code: form.code, description: form.description };
      const result = await apiRequest(
        existing?.backendId ? `/admin/departments/${existing.backendId}/` : "/admin/departments/",
        { method: existing?.backendId ? "PATCH" : "POST", body: JSON.stringify(payload) },
      );
      const mapped = {
        id: result.code.toLowerCase(),
        backendId: result.id,
        name: result.name,
        code: result.code,
        description: result.description || "",
        head: result.description || "",
        adminId: existing?.adminId ?? null,
        active: result.is_active,
        slaHours: existing?.slaHours ?? 72,
        createdOn: result.created_at?.slice(0, 10),
      };
      setDepartments((list) =>
        existing
          ? list.map((item) => (item.id === existing.id ? { ...item, ...mapped } : item))
          : [...list, mapped],
      );
      record(
        "department",
        form.name,
        existing ? "Department details edited." : "Department created.",
      );
      return mapped;
    }
    if (existing) {
      replace(setDepartments, existing.id, form);
      record(
        "department",
        form.name,
        existing.adminId !== form.adminId
          ? "Department Admin changed."
          : "Department details edited.",
      );
    } else {
      setDepartments((list) => [
        ...list,
        { ...form, id: form.code.toLowerCase(), active: true, createdOn: now().slice(0, 10) },
      ]);
      record("department", form.name, "Department created.");
    }
  }
  async function setDepartmentActive(dept, active) {
    if (user?.tokens?.access && user.role === "super_admin" && dept.backendId) {
      const result = await apiRequest(`/admin/departments/${dept.backendId}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: active }),
      });
      setDepartments((list) =>
        list.map((item) => (item.id === dept.id ? { ...item, active: result.is_active } : item)),
      );
      record(
        "department",
        dept.name,
        active ? "Department reactivated." : "Department deactivated.",
      );
      return;
    }
    replace(setDepartments, dept.id, { active });
    record("department", dept.name, active ? "Department reactivated." : "Department deactivated.");
  }

  async function assignDepartmentAdmin(dept, adminId) {
    if (user?.tokens?.access && user.role === "super_admin" && dept.backendId) {
      const result = await apiRequest(`/admin/departments/${dept.backendId}/admin/`, {
        method: "POST",
        body: JSON.stringify({ user_id: Number(adminId) }),
      });
      setUsers((list) =>
        list.map((item) => (String(item.id) === String(result.id) ? result : item)),
      );
      setDepartments((list) =>
        list.map((item) => (item.id === dept.id ? { ...item, adminId: result.id } : item)),
      );
      record(
        "department_admin_assigned",
        dept.name,
        `${result.name} assigned as department administrator.`,
      );
      return result;
    }
    const selected = users.find((item) => String(item.id) === String(adminId));
    if (!selected) throw new Error("Choose an active department administrator.");
    setUsers((list) =>
      list.map((item) =>
        item.id === selected.id
          ? { ...item, department: dept.id, departmentIds: [dept.backendId] }
          : item,
      ),
    );
    setDepartments((list) =>
      list.map((item) => (item.id === dept.id ? { ...item, adminId: selected.id } : item)),
    );
    record(
      "department_admin_assigned",
      dept.name,
      `${selected.name} assigned as department administrator.`,
    );
    return selected;
  }

  // POST/PATCH /api/admin/service-areas/
  async function saveArea(form, existing) {
    if (user?.tokens?.access && user.role === "super_admin") {
      const payload = {
        city: form.city,
        locality: form.name,
        ward_name: form.ward,
        zone: form.zone,
      };
      const result = await apiRequest(
        existing?.backendId
          ? `/admin/service-areas/${existing.backendId}/`
          : "/admin/service-areas/",
        { method: existing?.backendId ? "PATCH" : "POST", body: JSON.stringify(payload) },
      );
      const mapped = {
        id: String(result.id),
        backendId: result.id,
        name: result.locality,
        city: result.city,
        ward: result.ward_name || result.ward_code || "",
        zone: result.zone || "",
        active: result.is_active,
      };
      setAreas((list) =>
        existing
          ? list.map((item) => (item.id === existing.id ? { ...item, ...mapped } : item))
          : [...list, mapped],
      );
      record("service_area", form.name, existing ? "Service area edited." : "Service area added.");
      return mapped;
    }
    if (existing) replace(setAreas, existing.id, form);
    else setAreas((list) => [...list, { ...form, id: `a${Date.now()}`, active: true }]);
    record("service_area", form.name, existing ? "Service area edited." : "Service area added.");
  }
  async function setAreaActive(area, active) {
    if (user?.tokens?.access && user.role === "super_admin" && area.backendId) {
      const result = await apiRequest(`/admin/service-areas/${area.backendId}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: active }),
      });
      setAreas((list) =>
        list.map((item) => (item.id === area.id ? { ...item, active: result.is_active } : item)),
      );
      record(
        "service_area",
        area.name,
        active ? "Service area reactivated." : "Service area deactivated.",
      );
      return;
    }
    replace(setAreas, area.id, { active });
    record(
      "service_area",
      area.name,
      active ? "Service area reactivated." : "Service area deactivated.",
    );
  }

  // PUT /api/admin/sla-rules/
  async function saveSla(rules, nextEscalation) {
    const changed = rules.filter((r) => {
      const old = slaRules.find((o) => o.id === r.id);
      return old.resolutionHours !== r.resolutionHours || old.responseHours !== r.responseHours;
    });
    if (user?.tokens?.access && user.role === "super_admin") {
      await apiRequest("/admin/sla/", {
        method: "PUT",
        body: JSON.stringify({ rules, escalation: nextEscalation }),
      });
    }
    setSlaRules(rules);
    setEscalation(nextEscalation);
    record(
      "sla_config",
      "SLA rules",
      `${changed.length} rule${changed.length === 1 ? "" : "s"} updated; escalation thresholds saved.`,
    );
  }

  // PUT /api/admin/settings/
  async function saveSettings(section, values) {
    const keyBySection = {
      "Platform information": "platform_information",
      "Grievance categories": "categories",
      "Priority levels": "priorities",
      "Notification preferences": "notification_preferences",
      "General preferences": "general_preferences",
    };
    const key = keyBySection[section] ?? section;
    if (user?.tokens?.access && user.role === "super_admin") {
      const endpoint = key === "categories" ? "/admin/categories/" : "/admin/settings/";
      const body =
        key === "categories" ? { categories: values.categories } : { settings: { [key]: values } };
      const result = await apiRequest(endpoint, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      if (key === "categories" && Array.isArray(result)) {
        setSettings((s) => ({
          ...s,
          categories: result.map((row) => ({
            slug: row.slug,
            name: row.name,
            active: row.is_active,
            description: row.description || "",
          })),
        }));
      } else if (result.settings) setSettings((s) => ({ ...s, ...result.settings }));
    } else setSettings((s) => ({ ...s, ...values }));
    record("settings", section, `${section} settings saved.`);
  }

  const value = {
    users,
    departments,
    areas,
    slaRules,
    escalation,
    settings,
    audit,
    createStaff,
    updateUser,
    setUserStatus,
    saveDepartment,
    setDepartmentActive,
    assignDepartmentAdmin,
    saveArea,
    setAreaActive,
    saveSla,
    saveSettings,
    analytics,
    apiError,
  };
  return <SuperAdminContext.Provider value={value}>{children}</SuperAdminContext.Provider>;
}

export const useSuperAdmin = () => useContext(SuperAdminContext);
