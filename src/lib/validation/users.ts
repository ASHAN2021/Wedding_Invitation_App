import { z } from "zod";

import { emailSchema, newPasswordSchema } from "@/lib/validation/auth";

const personName = z.string().trim().min(1, "Enter a name").max(100);
const id = z.string().min(1).max(40);

/** Empty password = generate a temporary one and show it once. */
const optionalPassword = z.union([z.literal(""), newPasswordSchema]).optional();

export const createUserSchema = z.object({
  name: personName,
  email: emailSchema,
  role: z.enum(["SUPER_ADMIN", "USER"]),
  password: optionalPassword,
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const setUserActiveSchema = z.object({ userId: id, active: z.boolean() });

export const adminResetPasswordSchema = z.object({ userId: id, password: optionalPassword });

export const memberRoleSchema = z.enum(["ADMIN", "VIEWER"]);

export const assignMemberSchema = z.object({
  userId: id,
  weddingId: id,
  role: memberRoleSchema,
});

export const removeMemberSchema = z.object({ userId: id, weddingId: id });

/** Wedding Admin invites a helper by email (creates the account if needed). */
export const inviteHelperSchema = z.object({
  weddingId: id,
  name: personName,
  email: emailSchema,
  role: memberRoleSchema,
});
export type InviteHelperInput = z.infer<typeof inviteHelperSchema>;
