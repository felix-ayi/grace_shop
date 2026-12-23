import "server-only";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import type { AuthenticatedUser } from "@/server/auth/session";
import {
  categorySchema,
  productCreateSchema,
  productUpdateSchema,
  PRODUCT_UNITS,
} from "@/lib/catalog-validation";

export type CatalogSearchParams = {
  q?: string | string[];
  category?: string | string[];
  state?: string | string[];
  sort?: string | string[];
  view?: string | string[];
};

export type CatalogProduct = {
  id: string;
  name: string;
  reference: string;
  barcode: string | null;
  description: string | null;
  imageUrl: string | null;
  purchasePrice: string;
  salePrice: string;
  quantityOnHand: string;
  alertThreshold: string;
  unit: (typeof PRODUCT_UNITS)[number];
  isActive: boolean;
  archivedAt: Date | null;
  category: { id: string; name: string; colorHex: string | null; icon: string | null };
};

export type CatalogCategory = {
  id: string;
  name: string;
  slug: string;
  colorHex: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  archivedAt: Date | null;
  productCount: number;
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value.length === 1 ? value[0] : "") : (value ?? "");
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr-TG");
}

function slugify(value: string): string {
  return normalizeSearch(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function decimalState(value: Decimal | string | number | null | undefined): Decimal {
  if (value === null || value === undefined) return new Decimal(0);
  return new Decimal(value.toString());
}

export function validateProductCreate(input: unknown) {
  return productCreateSchema.safeParse(input);
}

export function validateProductUpdate(input: unknown) {
  return productUpdateSchema.safeParse(input);
}

export function validateCategory(input: unknown) {
  return categorySchema.safeParse(input);
}

export async function listCatalog(
  params: CatalogSearchParams,
): Promise<{
  products: CatalogProduct[];
  categories: CatalogCategory[];
  search: string;
  categoryFilter: string;
  stateFilter: "active" | "archived" | "low" | "out";
  sort: "recent" | "name" | "price" | "stock";
  view: "grid" | "list";
}> {
  const search = firstParam(params.q).trim().slice(0, 100);
  const categoryFilter = firstParam(params.category).trim();
  const rawState = firstParam(params.state);
  const rawSort = firstParam(params.sort);
  const rawView = firstParam(params.view);
  const stateFilter: "active" | "archived" | "low" | "out" =
    rawState === "archived" || rawState === "low" || rawState === "out"
      ? rawState
      : "active";
  const sort: "recent" | "name" | "price" | "stock" =
    rawSort === "name" || rawSort === "price" || rawSort === "stock"
      ? rawSort
      : "recent";
  const view: "grid" | "list" = rawView === "list" ? "list" : "grid";

  const categoryRows = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  const categories: CatalogCategory[] = categoryRows.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    colorHex: category.colorHex,
    icon: category.icon,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    archivedAt: category.archivedAt,
    productCount: category._count.products,
  }));

  const where: Prisma.ProductWhereInput = {};
  if (categoryFilter) {
    where.categoryId = categoryFilter;
  }
  if (stateFilter === "archived") {
    where.OR = [{ isActive: false }, { archivedAt: { not: null } }];
  } else if (stateFilter === "active") {
    where.isActive = true;
    where.archivedAt = null;
  }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { reference: { contains: search, mode: "insensitive" } },
      { barcode: { contains: search, mode: "insensitive" } },
    ];
  }

  const rows = await prisma.product.findMany({
    where,
    include: { category: true },
  });
  let filtered = rows;

  if (search) {
    const normalizedSearch = normalizeSearch(search);
    filtered = filtered.filter((product) => {
      const searchable = normalizeSearch(
        [product.name, product.reference, product.barcode ?? ""].join(" "),
      );
      return searchable.includes(normalizedSearch);
    });
  }
  if (stateFilter === "low") {
    filtered = filtered.filter(
      (product) =>
        product.quantityOnHand.gt(0) &&
        product.quantityOnHand.lte(product.alertThreshold),
    );
  } else if (stateFilter === "out") {
    filtered = filtered.filter((product) => product.quantityOnHand.lte(0));
  }

  filtered.sort((left, right) => {
    if (sort === "name") return left.name.localeCompare(right.name, "fr");
    if (sort === "price") return right.salePrice.comparedTo(left.salePrice);
    if (sort === "stock") return right.quantityOnHand.comparedTo(left.quantityOnHand);
    return right.createdAt.getTime() - left.createdAt.getTime();
  });

  return {
    products: filtered.map((product) => ({
      id: product.id,
      name: product.name,
      reference: product.reference,
      barcode: product.barcode,
      description: product.description,
      imageUrl: product.imageUrl,
      purchasePrice: product.purchasePrice.toString(),
      salePrice: product.salePrice.toString(),
      quantityOnHand: product.quantityOnHand.toString(),
      alertThreshold: product.alertThreshold.toString(),
      unit: product.unit,
      isActive: product.isActive,
      archivedAt: product.archivedAt,
      category: {
        id: product.category.id,
        name: product.category.name,
        colorHex: product.category.colorHex,
        icon: product.category.icon,
      },
    })),
    categories,
    search,
    categoryFilter,
    stateFilter,
    sort,
    view,
  };
}

export async function createCategory(
  actor: AuthenticatedUser,
  input: unknown,
): Promise<CatalogCategory> {
  const parsed = validateCategory(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Catégorie invalide.");
  }

  let baseSlug = slugify(parsed.data.name);
  if (!baseSlug) baseSlug = "categorie";

  return prisma.$transaction(async (tx) => {
    let slug = baseSlug;
    let suffix = 2;
    while (await tx.category.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const category = await tx.category.create({
      data: {
        name: parsed.data.name,
        slug,
        colorHex: parsed.data.colorHex,
        icon: parsed.data.icon,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "CATEGORY_CREATE",
        entityType: "Category",
        entityId: category.id,
        afterState: {
          name: category.name,
          slug: category.slug,
          colorHex: category.colorHex,
          isActive: category.isActive,
        },
      },
    });
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      colorHex: category.colorHex,
      icon: category.icon,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      archivedAt: category.archivedAt,
      productCount: 0,
    };
  });
}

export async function updateCategory(
  actor: AuthenticatedUser,
  categoryId: string,
  input: unknown,
): Promise<CatalogCategory> {
  const parsed = validateCategory(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Catégorie invalide.");
  }
  return prisma.$transaction(async (tx) => {
    const before = await tx.category.findUnique({ where: { id: categoryId } });
    if (!before) throw new Error("Catégorie introuvable.");

    const nextSlug = slugify(parsed.data.name);
    const category = await tx.category.update({
      where: { id: categoryId },
      data: {
        name: parsed.data.name,
        slug: nextSlug || `categorie-${categoryId}`,
        colorHex: parsed.data.colorHex,
        icon: parsed.data.icon,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
        archivedAt: parsed.data.isActive ? null : new Date(),
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "CATEGORY_UPDATE",
        entityType: "Category",
        entityId: categoryId,
        beforeState: {
          name: before.name,
          slug: before.slug,
          colorHex: before.colorHex,
          isActive: before.isActive,
        },
        afterState: {
          name: category.name,
          slug: category.slug,
          colorHex: category.colorHex,
          isActive: category.isActive,
        },
      },
    });
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      colorHex: category.colorHex,
      icon: category.icon,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      archivedAt: category.archivedAt,
      productCount: await tx.product.count({ where: { categoryId } }),
    };
  });
}

export async function createProduct(
  actor: AuthenticatedUser,
  input: unknown,
): Promise<CatalogProduct> {
  const parsed = validateProductCreate(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Produit invalide.");
  }
  const purchasePrice = decimalState(parsed.data.purchasePrice);
  const salePrice = decimalState(parsed.data.salePrice);
  const quantity = decimalState(parsed.data.quantity);
  const alertThreshold = decimalState(parsed.data.alertThreshold);
  if (purchasePrice.isNegative() || salePrice.isNegative() || quantity.isNegative() || alertThreshold.isNegative()) {
    throw new Error("Les montants et quantités doivent être positifs.");
  }

  return prisma.$transaction(async (tx) => {
    const category = await tx.category.findUnique({
      where: { id: parsed.data.categoryId },
    });
    if (!category || !category.isActive || category.archivedAt) {
      throw new Error("La catégorie choisie est introuvable ou archivée.");
    }

    const product = await tx.product.create({
      data: {
        name: parsed.data.name,
        reference: parsed.data.reference,
        barcode: parsed.data.barcode,
        description: parsed.data.description,
        imageUrl: parsed.data.imageUrl,
        purchasePrice,
        salePrice,
        quantityOnHand: quantity,
        alertThreshold,
        unit: parsed.data.unit,
        categoryId: parsed.data.categoryId,
        isActive: parsed.data.isActive,
      },
      include: { category: true },
    });

    if (!quantity.isZero()) {
      const receipt = await tx.stockReceipt.create({
        data: {
          createdById: actor.id,
          reason: "Stock initial à la création du produit",
        },
      });
      await tx.stockMovement.create({
        data: {
          productId: product.id,
          createdById: actor.id,
          stockReceiptId: receipt.id,
          type: "RECEIPT",
          quantity,
          stockBefore: new Decimal(0),
          stockAfter: quantity,
          unitCost: purchasePrice,
          reason: "Stock initial à la création du produit",
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "PRODUCT_CREATE",
        entityType: "Product",
        entityId: product.id,
        afterState: {
          name: product.name,
          reference: product.reference,
          purchasePrice: product.purchasePrice.toString(),
          salePrice: product.salePrice.toString(),
          quantityOnHand: product.quantityOnHand.toString(),
          categoryId: product.categoryId,
        },
      },
    });

    return mapProduct(product);
  });
}

export async function updateProduct(
  actor: AuthenticatedUser,
  productId: string,
  input: unknown,
): Promise<CatalogProduct> {
  const parsed = validateProductUpdate(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Produit invalide.");
  }

  return prisma.$transaction(async (tx) => {
    const before = await tx.product.findUnique({
      where: { id: productId },
      include: { category: true },
    });
    if (!before) throw new Error("Produit introuvable.");

    if (parsed.data.categoryId) {
      const category = await tx.category.findUnique({
        where: { id: parsed.data.categoryId },
      });
      if (!category || !category.isActive || category.archivedAt) {
        throw new Error("La catégorie choisie est introuvable ou archivée.");
      }
    }

    const purchasePrice =
      parsed.data.purchasePrice !== undefined
        ? decimalState(parsed.data.purchasePrice)
        : before.purchasePrice;
    const salePrice =
      parsed.data.salePrice !== undefined
        ? decimalState(parsed.data.salePrice)
        : before.salePrice;
    const alertThreshold =
      parsed.data.alertThreshold !== undefined
        ? decimalState(parsed.data.alertThreshold)
        : before.alertThreshold;

    if (purchasePrice.isNegative() || salePrice.isNegative() || alertThreshold.isNegative()) {
      throw new Error("Les montants et quantités doivent être positifs.");
    }

    const product = await tx.product.update({
      where: { id: productId },
      data: {
        name: parsed.data.name,
        reference: parsed.data.reference,
        barcode: parsed.data.barcode,
        description: parsed.data.description,
        imageUrl: parsed.data.imageUrl,
        purchasePrice,
        salePrice,
        alertThreshold,
        unit: parsed.data.unit,
        categoryId: parsed.data.categoryId,
        isActive: parsed.data.isActive,
        archivedAt:
          parsed.data.isActive === false
            ? new Date()
            : parsed.data.isActive === true
              ? null
              : before.archivedAt,
      },
      include: { category: true },
    });

    if (!before.purchasePrice.eq(purchasePrice) || !before.salePrice.eq(salePrice)) {
      await tx.priceHistory.create({
        data: {
          productId,
          changedById: actor.id,
          previousPurchasePrice: before.purchasePrice,
          newPurchasePrice: purchasePrice,
          previousSalePrice: before.salePrice,
          newSalePrice: salePrice,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "PRODUCT_UPDATE",
        entityType: "Product",
        entityId: productId,
        beforeState: {
          name: before.name,
          reference: before.reference,
          purchasePrice: before.purchasePrice.toString(),
          salePrice: before.salePrice.toString(),
          categoryId: before.categoryId,
          isActive: before.isActive,
        },
        afterState: {
          name: product.name,
          reference: product.reference,
          purchasePrice: product.purchasePrice.toString(),
          salePrice: product.salePrice.toString(),
          categoryId: product.categoryId,
          isActive: product.isActive,
        },
      },
    });

    return mapProduct(product);
  });
}

function mapProduct(product: {
  id: string;
  name: string;
  reference: string;
  barcode: string | null;
  description: string | null;
  imageUrl: string | null;
  purchasePrice: Decimal;
  salePrice: Decimal;
  quantityOnHand: Decimal;
  alertThreshold: Decimal;
  unit: (typeof PRODUCT_UNITS)[number];
  isActive: boolean;
  archivedAt: Date | null;
  category: { id: string; name: string; colorHex: string | null; icon: string | null };
}): CatalogProduct {
  return {
    id: product.id,
    name: product.name,
    reference: product.reference,
    barcode: product.barcode,
    description: product.description,
    imageUrl: product.imageUrl,
    purchasePrice: product.purchasePrice.toString(),
    salePrice: product.salePrice.toString(),
    quantityOnHand: product.quantityOnHand.toString(),
    alertThreshold: product.alertThreshold.toString(),
    unit: product.unit,
    isActive: product.isActive,
    archivedAt: product.archivedAt,
    category: product.category,
  };
}
