import { describe, expect, it } from "vitest";
import { DEMO_PASSWORD, LOGIN_USERS, mockLogin } from "./mockUsers";

describe("demo login directory", () => {
  it("includes the Water Supply and Drainage administrator", () => {
    const neha = LOGIN_USERS.find((user) => user.email === "neha.bhosale@pmc.demo");

    expect(neha).toMatchObject({
      name: "Neha Bhosale",
      role: "department_admin",
      department: "Water Supply and Drainage",
      credentialsAvailable: true,
    });
  });

  it("can sign in as the Water Supply and Drainage administrator", () => {
    expect(mockLogin("neha.bhosale@pmc.demo", DEMO_PASSWORD)).toMatchObject({
      name: "Neha Bhosale",
      role: "department_admin",
    });
  });
});
