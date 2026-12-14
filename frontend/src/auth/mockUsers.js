// DEMO ONLY: sample accounts for trying each portal. Passwords in frontend code are never
// secure; real sign-in and permissions will be handled by the Django REST API.
import { SA_USERS } from "@/data/superAdmin";

export const DEMO_PASSWORD = "Demo@1234";

export const ROLES = {
  citizen: { label: "Citizen", home: "/citizen/dashboard" },
  department_admin: { label: "Department Admin", home: "/department-admin/dashboard" },
  officer: { label: "Department Officer", home: "/officer/dashboard" },
  field_worker: { label: "Field Worker", home: "/field-worker/dashboard" },
  super_admin: { label: "Super Admin", home: "/super-admin/dashboard" },
};

export const MOCK_USERS = [
  {
    id: 1,
    name: "Ananya Iyer",
    email: "citizen@urbanaffairs.demo",
    role: "citizen",
    department: "Citizen portal",
  },
  {
    id: 2,
    name: "Rohit Deshmukh",
    email: "deptadmin@urbanaffairs.demo",
    role: "department_admin",
    department: "Roads and Infrastructure",
  },
  {
    id: 6,
    name: "Vikram Singh",
    email: "electricaladmin@urbanaffairs.demo",
    role: "department_admin",
    department: "Electrical Department",
  },
  {
    id: 7,
    name: "Sanjay Patil",
    email: "sanjay.patil@pmc.demo",
    role: "department_admin",
    department: "Sanitation and Waste Management",
  },
  {
    id: 8,
    name: "Amit Desai",
    email: "amit.desai@pmc.demo",
    role: "department_admin",
    department: "Drainage and Storm Water",
  },
  {
    id: 9,
    name: "Nandita Joshi",
    email: "nandita.joshi@pmc.demo",
    role: "department_admin",
    department: "Public Infrastructure",
  },
  {
    id: 12,
    name: "Neha Bhosale",
    email: "neha.bhosale@pmc.demo",
    role: "department_admin",
    department: "Water Supply and Drainage",
  },
  {
    id: 3,
    name: "Meera Kulkarni",
    email: "officer@urbanaffairs.demo",
    role: "officer",
    department: "Sanitation and Waste Management",
  },
  {
    id: 4,
    name: "Suresh Yadav",
    email: "fieldworker@urbanaffairs.demo",
    role: "field_worker",
    department: "Sanitation and Waste Management",
  },
  {
    id: 5,
    name: "Kavita Menon",
    email: "superadmin@urbanaffairs.demo",
    role: "super_admin",
    department: "All departments",
  },
];

const DEPARTMENT_LABELS = {
  roads: "Roads and Infrastructure",
  sanitation: "Sanitation and Waste Management",
  water: "Water Supply and Drainage",
  electricity: "Electrical Department",
  drainage: "Drainage and Storm Water",
  parks: "Parks and Public Spaces",
};

const ADDITIONAL_DIRECTORY_PEOPLE = [
  {
    id: "directory-anil-gaikwad",
    name: "Anil Gaikwad",
    email: "anil.gaikwad@pmc.demo",
    role: "field_worker",
    department: "Water Supply and Drainage",
  },
];

const configuredPeople = new Set(MOCK_USERS.map((user) => `${user.name}:${user.role}`));

// The login chooser includes the complete people directory. Every listed demo profile is seeded
// with DEMO_PASSWORD by the backend command, so each account can be selected in development.
export const LOGIN_USERS = [
  ...MOCK_USERS.map((user) => ({ ...user, credentialsAvailable: true })),
  ...SA_USERS.filter((user) => !configuredPeople.has(`${user.name}:${user.role}`)).map((user) => ({
    id: `directory-${user.id}`,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department ? DEPARTMENT_LABELS[user.department] : "Citizen portal",
    credentialsAvailable: true,
  })),
  ...ADDITIONAL_DIRECTORY_PEOPLE.map((user) => ({ ...user, credentialsAvailable: true })),
];

// Stand-in for POST /api/auth/login. Returns the user (without any password) or null.
export function mockLogin(email, password) {
  if (password !== DEMO_PASSWORD) return null;
  return LOGIN_USERS.find((user) => user.email === email.trim().toLowerCase()) ?? null;
}
