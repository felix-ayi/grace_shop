import { describe, expect, it } from "vitest";
import { createManagedUserSchema, updateManagedUserSchema, resetManagedPasswordSchema } from "./user-validation";

const base={fullName:"Agnès Mensah",username:"agnes.m",password:"MotDePasseSecurise123",roleKey:"EMPLOYEE"};
describe("user management validation",()=>{
 it("accepts a valid new employee",()=>expect(createManagedUserSchema.safeParse(base).success).toBe(true));
 it("normalizes the username",()=>expect(createManagedUserSchema.parse(base).username).toBe("agnes.m"));
 it("rejects short passwords and invalid usernames",()=>{
  expect(createManagedUserSchema.safeParse({...base,password:"court"}).success).toBe(false);
  expect(createManagedUserSchema.safeParse({...base,username:"nom avec espace"}).success).toBe(false);
 });
 it("requires a role when changing role",()=>expect(updateManagedUserSchema.safeParse({action:"ROLE"}).success).toBe(false));
 it("validates password reset length",()=>expect(resetManagedPasswordSchema.safeParse({password:"short"}).success).toBe(false));
});
