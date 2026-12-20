import type { Metadata } from "next";
import localFont from "next/font/local";
import "./styles.css";
import "./collections.css";
import "./product.css";
import "./checkout.css";
import "./brands.css";
import "./shopfront.css";
import "./care.css";
import "./browse.css";
import "./reviews.css";
import "./research.css";
import "./helmet-finder.css";
import "./gear.css";
import "./gear-detail.css";
const geist = localFont({
  src: "../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2",
  weight: "100 900",
  display: "swap",
});
export const metadata: Metadata = {
  title: {
    template: "%s | Apex Relay",
    default: "Apex Relay | Motorsport Equipment",
  },
  description:
    "Racing helmets, driver gear, motorcycle suits, pit radios and gear for the track.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US">
      <body className={geist.className}>{children}</body>
    </html>
  );
}
