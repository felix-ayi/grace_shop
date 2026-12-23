import { describe, expect, it } from "vitest";
import { shopSettingsSchema } from "./settings-validation";

const base={name:"LA GRÂCE SHOP",phone:"+228 90 00 00 00",address:"Lomé",receiptFooter:"Merci",allowEmployeeDiscounts:false,employeeDiscountLimitPercent:"0",managerDiscountLimitPercent:"10"};
describe("shop settings validation",()=>{
 it("accepts valid shop settings",()=>expect(shopSettingsSchema.safeParse(base).success).toBe(true));
 it("rejects discount limits outside 0–100",()=>{
  expect(shopSettingsSchema.safeParse({...base,managerDiscountLimitPercent:"101"}).success).toBe(false);
  expect(shopSettingsSchema.safeParse({...base,employeeDiscountLimitPercent:"-1"}).success).toBe(false);
 });
 it("rejects invalid phone and missing shop name",()=>{
  expect(shopSettingsSchema.safeParse({...base,phone:"1"}).success).toBe(false);
  expect(shopSettingsSchema.safeParse({...base,name:""}).success).toBe(false);
 });
});
