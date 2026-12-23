import { z } from "zod";

export const cashSessionSchema = z.object({
  action: z.enum(["OPEN", "CLOSE"]),
  openingFloat: z.string().optional(),
  sessionId: z.string().uuid().optional(),
  countedCash: z.string().optional(),
  reason: z.string().trim().max(500).optional(),
});
