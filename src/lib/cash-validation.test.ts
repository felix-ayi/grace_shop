import { describe, expect, it } from "vitest";
import { cashSessionSchema } from "./cash-validation";

describe("cash session payload",()=>{
 it("accepts an opening float",()=>expect(cashSessionSchema.safeParse({action:"OPEN",openingFloat:"25000"}).success).toBe(true));
 it("accepts a cash session closing",()=>expect(cashSessionSchema.safeParse({action:"CLOSE",sessionId:"6b3a5f0e-1f43-4d0e-a8a2-0b0a1a7d4c21",countedCash:"35000"}).success).toBe(true));
 it("rejects unknown actions",()=>expect(cashSessionSchema.safeParse({action:"REOPEN"}).success).toBe(false));
});
