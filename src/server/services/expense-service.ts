import "server-only";
import { prisma } from "@/server/db";
import type { AuthenticatedUser } from "@/server/auth/session";
import { expenseSchema } from "@/lib/expense-validation";

export async function listExpenses(limit = 100) {
  const [expenses, categories] = await Promise.all([
    prisma.expense.findMany({
      take: limit,
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      include: { category: { select: { name: true } }, createdBy: { select: { fullName: true } } },
    }),
    prisma.expenseCategory.findMany({
      where: { archivedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return {
    categories,
    expenses: expenses.map((expense) => ({
      id: expense.id, label: expense.label, amount: expense.amount.toString(),
      expenseDate: expense.expenseDate, description: expense.description,
      category: expense.category.name, paymentMethod: expense.paymentMethod, createdBy: expense.createdBy.fullName,
    })),
  };
}

export async function createExpense(actor: AuthenticatedUser, input: unknown) {
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Dépense invalide.");
  const category = await prisma.expenseCategory.findFirst({
    where: { id: parsed.data.categoryId, archivedAt: null },
    select: { id: true },
  });
  if (!category) throw new Error("Catégorie de dépense introuvable.");
  const expenseDate = new Date(`${parsed.data.expenseDate}T00:00:00.000Z`);
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(741290442::bigint)`;
    const closedDay = await tx.dailyClosing.findUnique({ where: { businessDate: expenseDate }, select: { id: true } });
    if (closedDay) throw new Error("Cette journée est clôturée. Enregistrez la dépense avant la clôture ou suivez la procédure de correction.");
    const expense = await tx.expense.create({
      data: {
        categoryId: category.id,
        createdById: actor.id,
        label: parsed.data.label,
        amount: parsed.data.amount,
        paymentMethod: parsed.data.paymentMethod,
        expenseDate,
        description: parsed.data.description || null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id, action: "EXPENSE_CREATED", entityType: "Expense", entityId: expense.id,
        afterState: { label: expense.label, amount: expense.amount.toString(), expenseDate: parsed.data.expenseDate },
      },
    });
    return { id: expense.id };
  });
}
