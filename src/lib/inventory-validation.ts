import { z } from "zod";

const countedQuantity = z.string().trim().transform((v)=>v.replace(",","."))
 .refine((v)=>/^\d+(?:\.\d{1,3})?$/.test(v)&&Number(v)>=0,"Quantité comptée invalide.");

export const inventorySchema = z.object({
 reason:z.string().trim().min(3).max(500),
 items:z.array(z.object({productId:z.string().uuid(),countedQuantity})).min(1).max(500),
}).refine((v)=>new Set(v.items.map(i=>i.productId)).size===v.items.length,{
 message:"Un produit ne peut apparaître qu’une seule fois dans l’inventaire.",
 path:["items"],
});
