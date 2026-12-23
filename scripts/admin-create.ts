import "dotenv/config";
import argon2 from "argon2";
import { input, password } from "@inquirer/prompts";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { usernameSchema, newPasswordSchema } from "../src/lib/auth-validation";
import { z } from "zod";
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
  SYSTEM_ROLES,
} from "../src/server/auth/permission-catalog";

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Saisissez un nom d’au moins 2 caractères.")
  .max(160, "Le nom ne peut pas dépasser 160 caractères.");

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL est requis pour créer l’administratrice.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    if (await prisma.user.count()) {
      throw new Error(
        "Un compte existe déjà. Le parcours de premier administrateur est fermé.",
      );
    }

    const fullName = fullNameSchema.parse(
      await input({
        message: "Nom complet de l’administratrice",
        validate: (value) => {
          const result = fullNameSchema.safeParse(value);
          return result.success || result.error.issues[0]?.message || "Nom invalide.";
        },
      }),
    );
    const username = usernameSchema.parse(
      await input({
        message: "Identifiant de connexion",
        validate: (value) => {
          const result = usernameSchema.safeParse(value);
          return (
            result.success ||
            result.error.issues[0]?.message ||
            "Identifiant invalide."
          );
        },
      }),
    );
    const chosenPassword = await password({
      message: "Mot de passe (12 caractères minimum)",
      mask: "*",
      validate: (value) => {
        const result = newPasswordSchema.safeParse(value);
        return (
          result.success ||
          result.error.issues[0]?.message ||
          "Mot de passe invalide."
        );
      },
    });
    const confirmedPassword = await password({
      message: "Confirmer le mot de passe",
      mask: "*",
    });

    if (chosenPassword !== confirmedPassword) {
      throw new Error("Les deux mots de passe ne correspondent pas.");
    }

    const passwordHash = await argon2.hash(chosenPassword, {
      type: argon2.argon2id,
    });

    await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`
        SELECT pg_advisory_xact_lock(741290440::bigint)
      `;

      if (await transaction.user.count()) {
        throw new Error(
          "Un compte a été créé entre-temps. Aucun administrateur supplémentaire n’a été ajouté.",
        );
      }

      const roleIds = new Map<string, string>();

      for (const roleDefinition of SYSTEM_ROLES) {
        const role = await transaction.role.upsert({
          where: { key: roleDefinition.key },
          create: roleDefinition,
          update: {},
        });
        roleIds.set(roleDefinition.key, role.id);
      }

      const permissionIds = new Map<string, string>();

      for (const permissionDefinition of PERMISSION_CATALOG) {
        const permission = await transaction.permission.upsert({
          where: { key: permissionDefinition.key },
          create: permissionDefinition,
          update: {},
        });
        permissionIds.set(permissionDefinition.key, permission.id);
      }

      const rolePermissionRows: { roleId: string; permissionId: string }[] = [];

      for (const roleDefinition of SYSTEM_ROLES) {
        const roleId = roleIds.get(roleDefinition.key);

        if (!roleId) {
          throw new Error(`Le rôle ${roleDefinition.key} n’a pas été initialisé.`);
        }

        for (const permissionKey of DEFAULT_ROLE_PERMISSIONS[roleDefinition.key]) {
          const permissionId = permissionIds.get(permissionKey);

          if (!permissionId) {
            throw new Error(`Permission inconnue : ${permissionKey}.`);
          }

          rolePermissionRows.push({ roleId, permissionId });
        }
      }

      await transaction.rolePermission.createMany({
        data: rolePermissionRows,
        skipDuplicates: true,
      });

      const administratorRoleId = roleIds.get("ADMINISTRATOR");

      if (!administratorRoleId) {
        throw new Error("Le rôle administrateur n’a pas été initialisé.");
      }

      const administrator = await transaction.user.create({
        data: {
          username,
          fullName,
          passwordHash,
          roleId: administratorRoleId,
        },
      });

      await transaction.auditLog.create({
        data: {
          actorId: administrator.id,
          action: "ACCOUNT_BOOTSTRAP",
          entityType: "User",
          entityId: administrator.id,
          afterState: {
            username,
            roleKey: "ADMINISTRATOR",
          },
        },
      });
    });

    console.info(`Compte administrateur créé pour « ${fullName} » (${username}).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Échec de la création du premier administrateur :", error);
  process.exitCode = 1;
});
