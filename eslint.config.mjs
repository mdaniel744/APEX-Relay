import next from "eslint-config-next";
const config = [
  {ignores:[".next-search/**", ".next-ecom/**", ".next-care/**", ".next-motion/**", ".next-products/**", ".next-store/**", ".next-payments/**"]},
  ...next,
  {
    rules: {
      "@next/next/no-img-element": "off",
      "@next/next/no-html-link-for-pages": "off",
      "react/no-unescaped-entities": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
    },
  },
];
export default config;
