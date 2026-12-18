# Apex Relay Store

A Next.js 16 storefront for US motorsport equipment, with guest orders, size and component inventory, an editable catalog, product SEO, Stripe Checkout and an optional Merchant Center source. Version 3 adds credit and debit cards, bank transfers and stablecoin payments while keeping existing product paths and SKUs.

## Open locally

Use Node.js 24 or newer. On Windows, extract the project and run Start-Racing-Store.cmd. The source launcher installs locked dependencies on first use, seeds the database, and launches the production build when available. It opens the development server if no build exists. Leave the window open. The launcher uses the first free port from 4547 to 4562 and verifies the version and home page before opening a browser. If versions 1 and 2 are running on ports 4547 and 4548, the payment update will normally open at http://127.0.0.1:4549/. Use the printed address. Close older versions before handling orders, since launches from the same folder can share store data.

For a fresh local install from source, run the following commands in the project directory. Use npm.cmd on Windows if PowerShell blocks npm.ps1.

```sh
npm ci
npm run setup
npm run build
npm run launch
```

The production build directory is .next-payments. Rebuild after code or image changes and restart the process. The local launcher binds to loopback. Use a managed Node service with HTTPS and a production reverse proxy for a future deployment. Keep environment variables on the server. The separate Windows archive is for a local, offline-payment installation and does not require npm or a build.

## Review the store

- Open /products/lean?variant=LEAN-38 to check a deep link, image zoom, available sizes, stock, matching gear, delivery and Buy now. Check /products/set-0 for three independently sized components or /communications/kit-builder for radio, audio, wiring and headset combinations.
- Open /shop, use the tag filters, or follow tags from any product. Each family has one canonical path. ProductGroup, Product, Offer and breadcrumb data are rendered on the server. Catalog and pagination routes are in /sitemap.xml. Private and transactional routes are excluded.
- Add gear, change sizes and quantities, then complete guest checkout with an invented address in the contiguous US. Review shipping and billing before placing an order. When the gateway is off, the server saves an unpaid order, reserves stock for 24 hours and issues a private tracking link. Cancel it in order details. Expired offline holds release on the next store interaction. The local version sends no payments or external mail.
- Sign in at /admin with the locally printed staff code. Use Products to edit headings, longer descriptions, metadata, image titles, alt text and comma-separated tags. Blank override fields use the product defaults. Review stock, orders and support requests in the other panels. Mailbox records notifications internally. Connect an email provider and test delivery before promising emailed confirmations.
- Inventory accepts JSON or simple CSV with headers sku,stock,price,status. Prices here are USD. Keep family values consistent and preview the update before applying. The last unreserved inventory edit can be rolled back. Shipping and delivery actions require a verified paid live order. Start online refunds at the processor. Reconcile bank refunds separately through the bank.

## Catalog and publication

The starter inventory, stock, prices, names, model codes, fit guidance and generated imagery are unverified. No approved racing safety credentials are implied. Before commercial use, replace these records with licensed and supplier-confirmed data. The review command is for the existing family and SKU layout. New models require their own records, image mapping and review.

1. Set APEX_ORIGIN to the final HTTPS origin in .env.local and configure APEX_SECRET with a long independent random signing key. Use at least 32 characters. Set separate APEX_ADMIN_KEY, APEX_CATALOG_KEY and APEX_SUPPORT_KEY values as needed. Protect staff access, check proxy headers and configure secure backups and rate limits.
2. Run `npm run catalog:review -- --template`. Copy test-output/review-catalog.json to a private file outside the project. Keep only the complete product families you intend to verify. Include all components in the same batch for sets.
3. Replace each named gallery file under public/gear with licensed photographs. Check that any shared picture paths suit every corresponding item. Replace hero and editorial art and review category and slide copy too. Fill in identifiers, evidence URLs, stock per variant, prices in cents, seller and image rights confirmation, apparel fields, descriptions and metadata. Record expiry dates in UTC.
4. Run `npm run catalog:review -- path/to/reviewed.json`. The validation checks the submitted fields and the image files. It cannot establish legal rights or certify equipment. After reviewing the output, back up the store, make sure there are no pending orders, and append `--apply DIGEST` using the digest from that run. Review the updates before enabling APEX_CATALOG_VERIFIED. Only accepted records with current evidence can appear publicly or take live payments.
5. Complete seller and customer service information, approved shipping and returns, legal text, tax collection, domain and gateway verification. The current information pages describe the checkout settings for review. Update them in the staff panel before release. Ground delivery uses $12.95 or free at $300, express $29.95 and seat freight $149. Check timing and destinations against actual operations. For district taxes or taxable shipping, replace the state rate calculation with an appropriate tax service.
6. Enable APEX_PUBLIC_STORE only with approved inventory on the intended HTTPS domain. Confirm the final HTML, canonical URLs, image URLs, robots rules, sitemap and product markup in production. Local and staging defaults block indexing. Test a purchase, a declined card, a delayed notification and a refund before opening sales.
7. Only after approval, enable APEX_GOOGLE_FEED for the verified source at /feeds/google/us-en.xml. It also requires public mode and live payments. The route returns 404 when disabled or no products qualify. The admin download and test-output XML are private audit files pointing at preview.invalid. Never submit those. No submission to Google is automated.

## Payments and data

### Choosing a method

In a private local installation, an unconfigured method saves the customer's preference on an unpaid order and holds inventory for 24 hours. The store never requests card details or wallet keys. These reservations do not collect money or automatically convert to paid orders after setup. Public checkout only offers live methods and cannot place an unpaid local reservation. The Windows package deliberately keeps all three methods offline. Use the source version to configure payments.

Copy .env.example to .env.local for private development or use secure server settings in production. Restart after configuration changes. Use the exact APEX_ORIGIN including the port. Keep the bank and Stripe values private. For live payments, use an HTTPS domain, long independent APEX_SECRET and APEX_ADMIN_KEY values, verified products, APEX_CATALOG_VERIFIED=true and APEX_LIVE_PAYMENTS=true. Set SALES_TAX_BPS to a JSON object of approved state rates in basis points. An explicit zero differs from an unset rate. The calculation covers merchandise only. Unknown rates block live payments to that state.

### Credit or debit card and cryptocurrency

Use the Stripe-hosted payment page. Supply STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET for the same Stripe environment. Start with test credentials and only use test payment data. For stablecoin checkout, first request and verify access with Stripe, then set APEX_CRYPTO_PROVIDER=stripe. Leave it blank for card-only Stripe checkout. The wallet option is limited to the supported stablecoins and networks shown on Stripe, with a USD 10,000 order limit.

Forward checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, refund.created, refund.updated and refund.failed to /api/stripe. The server checks signed events against the gateway mode, session, order, payment method, currency and total. The browser return alone cannot mark an order paid. A submitted wallet payment can remain in processing. Bound sessions keep stock until a verified result arrives. Monitor and retry failed deliveries. Resolve discrepancies before fulfillment.

### US bank transfers in USD

Supply APEX_BANK_BENEFICIARY, APEX_BANK_NAME, APEX_BANK_ROUTING_NUMBER and APEX_BANK_ACCOUNT_NUMBER using your bank's verified incoming transfer instructions. APEX_BANK_NOTE is optional. Check the destination independently before setting APEX_BANK_TRANSFER_ENABLED=true. Format checks cannot verify ownership. There is no automatic bank debit.

An eligible bank order reserves stock for five days. The private order page shows the destination, exact amount, order reference and deadline. A destination change hides instructions for older orders. Investigate changes or expired transfers manually before communicating with a customer. Keep order links private. A customer should never resend money because a confirmation is delayed.

Once the bank shows cleared funds, an administrator can match the bank transfer in Orders. Verify the order reference, enter the full USD amount and the unique transaction reference from the bank statement, then confirm receipt. Only a verified payment allows fulfillment. Duplicate references and partial payments cannot settle another order. Reconcile late payments, discrepancies and bank refunds manually outside the automatic workflow.

By default the project keeps a private data/store.sqlite file and signing key under data. Existing local installs can copy catalog, editorial and slide changes once from data/preview.sqlite. Old simulated payments and customer records remain separate. Set APEX_DATA_DIR to a secure writable location outside cloud sync for operational use. For PostgreSQL apply migrations/001_workspace.sql to a dedicated database and set DATABASE_URL and shared secrets before setup. The current adapter locks a store-wide record for inventory changes. Review throughput and move to normalized transactions before scaling. Restrict database and staff access, run backup and restore drills, and set customer retention procedures before public operation.

## Verification

Run the following from a source installation. The XML parser needs Python 3. The browser checks use installed Edge or Chrome on Windows, or CHROME_PATH.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run check:seo
npm run integration
npm run e2e
npm run feed
```

The included SEO crawl report covers the packaged baseline. Integration tests use temporary order storage. The Stripe tests use signed local events and stubbed network calls. A live processor payment has not been performed.
