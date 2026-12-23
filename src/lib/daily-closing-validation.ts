import { z } from "zod";
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v)=>{const d=new Date(\`\${v}T00:00:00.000Z\`);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;},"Date invalide.");
const money = z.string().trim().regex(/^\d+$/,"Le montant doit être un nombre entier en FCFA.");
export const dailyClosingSchema = z.object({
 action:z.enum(["CLOSE","CORRECT"]),
 businessDate:date,
 countedCash:money,
 reason:z.string().trim().max(500).optional(),
}).refine(v=>v.action!=="CORRECT"||Boolean(v.reason&&v.reason.length>=3),{message:"Un motif de correction d’au moins 3 caractères est obligatoire.",path:["reason"]});
