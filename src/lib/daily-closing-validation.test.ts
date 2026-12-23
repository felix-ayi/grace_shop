import { describe, expect, it } from "vitest";
import { dailyClosingSchema } from "./daily-closing-validation";

const base={action:"CLOSE",businessDate:"2026-12-23",countedCash:"125000"};
describe("daily closing validation",()=>{
 it("accepts a valid closing",()=>expect(dailyClosingSchema.safeParse(base).success).toBe(true));
 it("rejects impossible dates and decimal XOF cash",()=>{
  expect(dailyClosingSchema.safeParse({...base,businessDate:"2026-02-30"}).success).toBe(false);
  expect(dailyClosingSchema.safeParse({...base,countedCash:"12.5"}).success).toBe(false);
 });
 it("requires a reason for correction",()=>{
  expect(dailyClosingSchema.safeParse({...base,action:"CORRECT"}).success).toBe(false);
  expect(dailyClosingSchema.safeParse({...base,action:"CORRECT",reason:"Erreur de comptage"}).success).toBe(true);
 });
});
