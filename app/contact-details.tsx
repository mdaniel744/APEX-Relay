import { interimAddress, type PublicContact } from "../lib/business";
import { Mail, Phone, Clock3, MapPin } from "lucide-react";
export function ContactDetails({ details }: { details: PublicContact }) {
  const { company, email, phone, hours, address } = details;
  if (!company && !phone && !email && !hours && !address) return null;
  return (
    <address className="contactDetails">
      {company && <strong>{company}</strong>}
      {address && (
        <span>
          <MapPin aria-hidden />
          <span className="address-lines">
            {address === interimAddress && (
              <small>Placeholder address · No mail or returns</small>
            )}
            {address}
          </span>
        </span>
      )}
      {email && (
        <a href={"mailto:" + email}>
          <Mail />
          {email}
        </a>
      )}
      {phone && (
        <a href={"tel:" + phone.replace(/[^\d+]/g, "")}>
          <Phone />
          {phone}
        </a>
      )}
      {hours && (
        <span>
          <Clock3 />
          {hours}
        </span>
      )}
    </address>
  );
}
