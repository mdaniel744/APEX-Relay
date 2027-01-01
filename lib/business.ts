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
export function storeSchema(
  base: string,
  contact: PublicContact,
  customReturns = false,
) {
  return {
    "@type": "OnlineStore",
    "@id": base + "/#store",
    name: "Apex Relay",
    url: base + "/",
    ...(contact.company && { legalName: contact.company }),
    ...(contact.email && { email: contact.email }),
    ...(contact.phone && { telephone: contact.phone }),
    ...(contact.address && {
      address:
        contact.address === businessAddress
          ? {
              "@type": "PostalAddress",
              streetAddress: "3620 N Pacific Hwy",
              addressLocality: "Medford",
              addressRegion: "OR",
              postalCode: "97501",
              addressCountry: "US",
            }
          : contact.address,
    }),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      url: base + "/contact",
      ...(contact.email && { email: contact.email }),
      ...(contact.phone && { telephone: contact.phone }),
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      merchantReturnLink: base + "/returns",
      ...(!customReturns && {
        applicableCountry: "US",
        returnPolicyCategory:
          "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 30,
        customerRemorseReturnFees:
          "https://schema.org/ReturnFeesCustomerResponsibility",
        itemDefectReturnFees: "https://schema.org/FreeReturn",
        itemCondition: "https://schema.org/NewCondition",
      }),
    },
  };
}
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
