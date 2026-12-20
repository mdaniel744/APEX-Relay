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
const previousPlaceholder = "123 Example Street, Anytown, USA";
const businessAddress = "3620 N Pacific Hwy, Medford, OR 97501";
export function publicContact(saved?: PublicContact): PublicContact {
  // Older settings may contain the example address saved by the staff form.
  const address =
    [saved?.address, process.env.APEX_PUBLIC_ADDRESS]
      .map((value) => value?.trim())
      .find((value) => value && value !== previousPlaceholder) ||
    businessAddress;
  if (saved) return { ...saved, address };
  return {
    company: process.env.APEX_PUBLIC_COMPANY?.trim() || "",
    email:
      process.env.APEX_PUBLIC_EMAIL?.trim() || "support@apexrelaysports.com",
    phone: process.env.APEX_PUBLIC_PHONE?.trim() || "",
    hours: process.env.APEX_PUBLIC_HOURS?.trim() || "",
    address,
  };
}
