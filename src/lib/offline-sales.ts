export type OfflineSalePayload = {
  idempotencyKey: string;
  items: Array<{ productId: string; quantity: string }>;
  discountAmount: string;
  note: string;
  payments: Array<{ method: "CASH" | "TMONEY" | "FLOOZ"; amount: string; cashReceived?: string }>;
};

export type OfflineSaleDraft = {
  id: string;
  userId: string;
  createdAt: string;
  total: string;
  itemCount: number;
  summary: string[];
  payload: OfflineSalePayload;
  status: "pending" | "blocked";
  error?: string;
};

const DATABASE_NAME = "smart-boutique-offline";
const DATABASE_VERSION = 1;
const STORE_NAME = "pending-sales";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("Le stockage hors connexion n’est pas disponible sur cet appareil."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Impossible d’ouvrir le stockage local."));
  });
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Erreur de stockage local."));
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Écriture locale impossible."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Écriture locale annulée."));
  });
}

export function createOfflineSaleDraft(input: {
  userId: string;
  payload: OfflineSalePayload;
  total: string;
  summary: string[];
  id?: string;
  createdAt?: string;
}): OfflineSaleDraft {
  return {
    id: input.id ?? input.payload.idempotencyKey,
    userId: input.userId,
    createdAt: input.createdAt ?? new Date().toISOString(),
    total: input.total,
    itemCount: input.payload.items.length,
    summary: input.summary,
    payload: input.payload,
    status: "pending",
  };
}

export function filterOfflineSalesForUser(
  drafts: OfflineSaleDraft[],
  userId: string,
): OfflineSaleDraft[] {
  return drafts
    .filter((draft) => draft.userId === userId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function shouldRetryOfflineSale(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

export async function saveOfflineSale(draft: OfflineSaleDraft): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const done = transactionComplete(transaction);
    transaction.objectStore(STORE_NAME).put(draft);
    await done;
  } finally {
    database.close();
  }
}

export async function listOfflineSales(userId: string): Promise<OfflineSaleDraft[]> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const done = transactionComplete(transaction);
    const records = await requestValue(transaction.objectStore(STORE_NAME).getAll()) as OfflineSaleDraft[];
    await done;
    return filterOfflineSalesForUser(records, userId);
  } finally {
    database.close();
  }
}

export async function updateOfflineSale(
  id: string,
  patch: Pick<OfflineSaleDraft, "status"> & { error?: string },
): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const done = transactionComplete(transaction);
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => {
      const existing = request.result as OfflineSaleDraft | undefined;
      if (existing) store.put({ ...existing, ...patch });
    };
    await done;
  } finally {
    database.close();
  }
}

export async function removeOfflineSale(id: string): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const done = transactionComplete(transaction);
    transaction.objectStore(STORE_NAME).delete(id);
    await done;
  } finally {
    database.close();
  }
}
