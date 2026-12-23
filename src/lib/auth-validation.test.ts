import { describe, expect, it } from "vitest";
import {
  loginCredentialsSchema,
  newPasswordSchema,
  usernameSchema,
} from "./auth-validation";

describe("validation des identifiants", () => {
  it("normalise l’identifiant sans modifier le mot de passe", () => {
    expect(
      loginCredentialsSchema.parse({
        username: "  Gloria.Shop ",
        password: "  mot de passe  ",
      }),
    ).toEqual({ username: "gloria.shop", password: "  mot de passe  " });
  });

  it("refuse les caractères non autorisés dans un identifiant administrateur", () => {
    expect(usernameSchema.safeParse("admin@example.com").success).toBe(false);
    expect(usernameSchema.parse("  Gloria_01 ")).toBe("gloria_01");
  });

  it("impose une longueur minimale et maximale au nouveau mot de passe", () => {
    expect(newPasswordSchema.safeParse("trop-court").success).toBe(false);
    expect(newPasswordSchema.safeParse("a".repeat(12)).success).toBe(true);
    expect(newPasswordSchema.safeParse("a".repeat(129)).success).toBe(false);
  });
});
