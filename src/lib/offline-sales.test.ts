import { describe, expect, it } from "vitest";
import {
  createOfflineSaleDraft,
  filterOfflineSalesForUser,
  shouldRetryOfflineSale,
  type OfflineSalePayload,
} from "./offline-sales";

const payload: OfflineSalePayload = {
  idempotencyKey: "sale-offline-00000001",
  items: [{ productId: "product-1", quantity: "2" }],
  discountAmount: "0",
  note: "",
  payments: [{ method: "CASH", amount: "2500", cashReceived: "2500" }],
};

describe("offline sales", () => {
  it("creates a durable draft tied to the current user and idempotency key", () => {
    const draft = createOfflineSaleDraft({
      userId: "cashier-1",
      payload,
      total: "2500",
      summary: ["Eau minérale"],
      createdAt: "2026-12-24T05:00:00.000Z",
    });

    expect(draft.id).toBe(payload.idempotencyKey);
    expect(draft.userId).toBe("cashier-1");
    expect(draft.status).toBe("pending");
    expect(draft.itemCount).toBe(1);
    expect(draft.payload).toEqual(payload);
  });

  it("filters and orders drafts by the authenticated user", () => {
    const mine = createOfflineSaleDraft({
      userId: "cashier-1",
      payload,
      total: "2500",
      summary: [],
      createdAt: "2026-12-24T05:00:00.000Z",
    });
    const another = createOfflineSaleDraft({
      userId: "cashier-2",
      payload: { ...payload, idempotencyKey: "sale-offline-00000002" },
      total: "900",
      summary: [],
      createdAt: "2026-12-24T04:00:00.000Z",
    });
    const later = createOfflineSaleDraft({
      userId: "cashier-1",
      payload: { ...payload, idempotencyKey: "sale-offline-00000003" },
      total: "1000",
      summary: [],
      createdAt: "2026-12-24T06:00:00.000Z",
    });

    expect(filterOfflineSalesForUser([later, another, mine], "cashier-1").map((draft) => draft.id))
      .toEqual([mine.id, later.id]);
  });

  it.each([408, 429, 500, 503])("keeps HTTP %i responses retryable", (status) => {
    expect(shouldRetryOfflineSale(status)).toBe(true);
  });

  it.each([400, 401, 403, 404, 409])("marks HTTP %i responses for user attention", (status) => {
    expect(shouldRetryOfflineSale(status)).toBe(false);
  });
});
