import { describe, expect, it } from "vitest";
import { inventorySchema } from "./inventory-validation";
const base={reason:"Inventaire physique du soir",items:[{productId:"6b3a5f0e-1f43-4d0e-a8a2-0b0a1a7d4c21",countedQuantity:"0"}]};
describe("physical inventory validation",()=>{
 it("accepts zero as a counted quantity",()=>expect(inventorySchema.safeParse(base).success).toBe(true));
 it("rejects negative quantities and duplicate products",()=>{
  expect(inventorySchema.safeParse({...base,items:[{...base.items[0],countedQuantity:"-1"}]}).success).toBe(false);
  expect(inventorySchema.safeParse({...base,items:[...base.items,...base.items]}).success).toBe(false);
 });
 it("requires an inventory reason",()=>expect(inventorySchema.safeParse({...base,reason:"x"}).success).toBe(false));
});
