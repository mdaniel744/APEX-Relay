import { z } from "zod";

// Only public details belong here. Blank fields are deliberately hidden.
export const businessFields = z.object({
  company: z.string().trim().max(140),
  email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.union([z.email(), z.literal("")])),
  phone: z
    .string()
    .trim()
    .max(32)
    .refine(
      (value) =>
        !value ||
        (/^\+?[\d. ()-]+$/.test(value) &&
          /^\d{7,15}$/.test(value.replace(/\D/g, ""))),
    ),
  hours: z.string().trim().max(180),
  address: z.string().trim().max(240),
});
export type PublicContact = z.infer<typeof businessFields>;
export const interimAddress = "123 Example Street, Anytown, USA";
export function publicContact(saved?: PublicContact): PublicContact {
  if (saved) return saved;
  return {
    company: process.env.APEX_PUBLIC_COMPANY?.trim() || "",
    email:
      process.env.APEX_PUBLIC_EMAIL?.trim() || "support@apexrelaysports.com",
    phone: process.env.APEX_PUBLIC_PHONE?.trim() || "",
    hours: process.env.APEX_PUBLIC_HOURS?.trim() || "",
    address: process.env.APEX_PUBLIC_ADDRESS?.trim() || interimAddress,
  };
}
