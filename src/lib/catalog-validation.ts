import { z } from "zod";

export const PRODUCT_UNITS = [
  "PIECE",
  "BOTTLE",
  "CAN",
  "CARTON",
  "PACK",
  "METER",
  "ROLL",
  "LOT",
] as const;

export const productCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Le nom du produit est requis.")
    .max(180, "Le nom ne peut pas dépasser 180 caractères."),
  reference: z
    .string()
    .trim()
    .min(1, "La référence est requise.")
    .max(80, "La référence ne peut pas dépasser 80 caractères."),
  barcode: z
    .string()
    .trim()
    .max(80, "Le code-barres ne peut pas dépasser 80 caractères.")
    .optional()
    .transform((value) => (value ? value : null)),
  description: z
    .string()
    .trim()
    .max(2000, "La description ne peut pas dépasser 2000 caractères.")
    .optional()
    .transform((value) => (value ? value : null)),
  imageUrl: z
    .string()
    .trim()
    .max(500, "L’adresse de l’image ne peut pas dépasser 500 caractères.")
    .refine(
      (value) => value === "" || /^https?:\/\/\S+$/i.test(value),
      "Adresse d’image invalide.",
    )
    .optional()
    .transform((value) => (value ? value : null)),
  purchasePrice: z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .refine((value) => /^\d+(?:[.,]\d{0,2})?$/.test(value.replace(",", ".")), {
      message: "Le prix d’achat doit être un montant positif.",
    })
    .transform((value) => value.replace(",", ".")),
  salePrice: z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .refine((value) => /^\d+(?:[.,]\d{0,2})?$/.test(value.replace(",", ".")), {
      message: "Le prix de vente doit être un montant positif.",
    })
    .transform((value) => value.replace(",", ".")),
  quantity: z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .refine((value) => /^\d+(?:[.,]\d{0,3})?$/.test(value.replace(",", ".")), {
      message: "La quantité doit être positive.",
    })
    .transform((value) => value.replace(",", ".")),
  alertThreshold: z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .refine((value) => /^\d+(?:[.,]\d{0,3})?$/.test(value.replace(",", ".")), {
      message: "Le seuil d’alerte doit être positif.",
    })
    .transform((value) => value.replace(",", ".")),
  unit: z.enum(PRODUCT_UNITS),
  categoryId: z.string().uuid("Catégorie invalide."),
  isActive: z.boolean().optional().default(true),
});

export const productUpdateSchema = productCreateSchema.partial().omit({
  quantity: true,
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Le nom de la catégorie est requis.")
    .max(100, "Le nom ne peut pas dépasser 100 caractères."),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "La couleur doit être au format hexadécimal.")
    .optional()
    .transform((value) => (value ? value : null)),
  icon: z
    .string()
    .trim()
    .max(80, "Le nom de l’icône ne peut pas dépasser 80 caractères.")
    .optional()
    .transform((value) => (value ? value : null)),
  sortOrder: z.coerce
    .number()
    .int("L’ordre doit être un entier.")
    .min(0, "L’ordre ne peut pas être négatif.")
    .max(9999, "L’ordre est trop élevé.")
    .optional()
    .default(0),
  isActive: z.boolean().optional().default(true),
});
