# Apex Relay Store

A Next.js 16 storefront for US motorsport equipment, with guest orders, size and component inventory, an editable catalog, product SEO, Stripe Checkout and an optional Merchant Center source. Version 3 adds credit and debit cards, bank transfers and stablecoin payments while keeping existing product paths and SKUs.

## Open locally

Use Node.js 24 or newer. On Windows, extract the project and run Start-Racing-Store.cmd. The source launcher installs locked dependencies on first use, seeds the database, and launches the production build when available. It opens the development server if no build exists. Leave the window open in this mode. The launcher prefers http://127.0.0.1:4548/, reuses a verified running store and falls back to another available port between 4547 and 4562. Use the printed address. Close older versions before handling orders, since launches from the same folder can share store data.

To keep a built local preview running after closing PowerShell, run `.\Start-Racing-Store.cmd --background` from the project folder. After a local rebuild, use `.\Start-Racing-Store.cmd --restart` to switch to the new version. This restarts background previews registered by this project, including the previous catalog build. Stop it with `.\Start-Racing-Store.cmd --stop` before rebuilding. It runs only on loopback for the current Windows session. A foreground server already running in another window will be reused and still needs that window open.

For a fresh local install from source, run the following commands in the project directory. Use npm.cmd on Windows if PowerShell blocks npm.ps1.

```sh
npm ci
npm run setup
npm run build
npm run launch
```

The Windows launcher checks for the new product catalog before reusing an open server. It uses a separate .next-search build to avoid interfering with earlier local sessions. Set APEX_LOCAL_PREVIEW=1 for both build and tests when using this directory. If the build is missing the launcher starts local development mode.

The production build directory is .next-payments. Rebuild after code or image changes and restart the process. The local launcher binds to loopback. Use a managed Node service with HTTPS and a production reverse proxy for a future deployment. Keep environment variables on the server. The separate Windows archive is for a local, offline-payment installation and does not require npm or a build.

## Review the store

The sample links below apply to a standalone test database. After linking, check an active product from the ECOM inventory instead.

- Open /products/lean?variant=LEAN-38 to check a deep link, image zoom, available sizes, stock, matching gear, delivery and Buy now. Check /products/set-0 for three independently sized components or /communications/kit-builder for radio, audio, wiring and headset combinations.
- Open /shop, use the tag filters, or follow tags from any product. Each family has one canonical path. ProductGroup, Product, Offer and breadcrumb data are rendered on the server. Catalog and pagination routes are in /sitemap.xml. Private and transactional routes are excluded.
- Add gear, change sizes and quantities, then complete guest checkout with an invented address in the contiguous US. Review shipping and billing before placing an order. When the gateway is off, the server saves an unpaid order, reserves stock for 24 hours and issues a private tracking link. Cancel it in order details. Expired offline holds release on the next store interaction. The local version sends no payments or external mail.
- Sign in at /admin with the locally printed staff code. Use Products to edit headings, longer descriptions, metadata, image titles, alt text and comma-separated tags. Blank override fields use the product defaults. Review stock, orders and support requests in the other panels. Mailbox records notifications internally. Connect an email provider and test delivery before promising emailed confirmations.
- Inventory accepts JSON or simple CSV with headers sku,stock,price,status. Prices here are USD. Keep family values consistent and preview the update before applying. The last unreserved inventory edit can be rolled back. Shipping and delivery actions require a verified paid live order. Start online refunds at the processor. Reconcile bank refunds separately through the bank.

## Imported racing equipment

The first store access adds 91 product families across 23 brands to both new and existing databases. The previous products remain available by their existing URLs. Open /shop or /brands to browse the imported models. The first catalog migration keeps staff edits, orders and prior SKU stock counts intact. New product data comes from lib/assortment.json and lib/brands.json. Each record includes a listing URL and a photo source. The model selection covers one photographed finish and its matching options at a single price.

The local store uses the recorded USD prices and test quantities. Some supplier variants are marked unavailable. Retailer availability does not establish stock at Apex Relay. For subsequent additions, keep the existing photo indexes and SKUs stable, append the new photo names, and increment catalogVersion in lib/import-catalog.ts. Import corrected stock or prices through the staff inventory panel.

## Sync products to ECOM

Apex Relay imports models into ECOM and reads back changes to the synced SKUs from the same Supabase project. Sign in to ECOM with the dedicated Apex Relay owner, save the name `Apex Relay` and domain `www.apexrelaysports.com`, and use English with the `products` URL path and no locale prefix. The importer checks the domain, store name and active owner membership before uploading. It never creates accounts, provisions a new project or changes another shop.

From PowerShell in this project, use these commands.

- `.\Sync-Apex-ECOM.cmd --plan` checks the local catalog and images offline.
- `.\Sync-Apex-ECOM.cmd` reads the matching store and reports planned changes without uploading.
- `.\Sync-Apex-ECOM.cmd --apply` uploads and verifies the media, brands, categories, product families, SKU rows and SEO settings. The npm equivalents on the same workstation are `npm run ecom:plan`, `npm run ecom:check` and `npm run ecom:sync`.

The first successful upload pins the store ID and saves a private verification report and content hashes in `data/ecom-sync.json`. Keep this file with the local database. Repeat the import from the workstation. The deployed server has only the public read key, so **Store desk → ECOM** shows the connection but cannot upload. Each import uses stable identifiers. If a run fails midway, fix the reported issue and run the same command again. The sync leaves active and archived products, staff edits, existing quantities and unrelated rows alone. It never deletes products. If an item was removed from ECOM, review the deletion before attempting to restore it.

New models and variants enter as drafts with zero stock. Verify licensing, identifiers, prices and actual quantities in ECOM before publishing. Images and logos are public in the dashboard's `store-images` bucket. SKU links resolve to the matching size on the storefront. Orders, payments, support requests and customer records stay in Apex Relay.

The Windows launcher uses the existing ECOM Dashboard environment file in the adjacent project directory. Set `APEX_ECOM_DASHBOARD_ENV` to its absolute path if the directory moved. The import uses the matching project URL and the dashboard's server credential. A local preview reads the storefront with the dashboard's public anon key only. Never copy the dashboard environment file into the app or commit it. On a separate server, set the public `APEX_ECOM_ANON_KEY` and the verified `APEX_ECOM_STORE_ID` for the matching tenant, with a persistent private data directory. The dashboard's service role key never goes on the server. The storefront refuses it and pauses sales. The CLI uses the existing store SQLite file unless the process has `DATABASE_URL` configured for the Apex Relay workspace.

## Read ECOM updates on the storefront

1. In ECOM, choose the dedicated Apex Relay store. Edit a synced SKU in Products. Enter a positive USD price and the available quantity, then set its status to Active when it is ready to sell. An optional sale price must be positive and below the regular price. Keep each SKU and its family association intact.
2. Open Store desk → ECOM to check the connection and count of visible SKUs. Inventory shows the current selling price and available units. Use Refresh inventory to force a read. Importing new models runs from the workstation and is unnecessary for normal dashboard edits.
3. Check the selected size on its product page and in the cart. Draft, archived, removed and invalid listings disappear, including from the sitemap. An active SKU with zero stock stays visible as sold out. The last active size controls whether its model appears. An empty store shows fit guides, brands and support. Public sales and Google feeds retain the existing product evidence and payment requirements.

The server reads only the linked tenant. It matches imported family and product IDs and checks the SKU. New models created only in ECOM need a matching local catalog entry. A family groups sizes. Archiving a family hides its SKUs. Changes to SKU names, descriptions, public project images, tags, SEO, prices, availability and publication are read on demand. Normal reads are cached for 12 seconds. Open shopping pages check for a new revision every 20 seconds while visible. Staff and checkout screens have separate refresh behavior. Checkout always queries ECOM again before accepting a new order and rejects outdated totals or insufficient units.

Apex Relay reserves inventory in its own order database. Available units equal the ECOM quantity less pending and sold quantities for the same linked store. Canceled and expired reservations are released. The reader never writes stock or orders to ECOM. Avoid deducting the same sales again in the dashboard. Independent installations with separate order databases do not share reservations.

Set `APEX_ECOM_REQUIRED=1` on the connected server along with its store ID and public anon key. A standalone test database with no link uses local products. With a link or required mode, a missing key, mismatched receipt or failed query pauses new sales and shows a retry message. Check `/api/health` for `catalogSource` (ecom, unavailable or local), `visibleProducts` and `visibleVariants`. No credentials are returned. Keep the service role credential on the workstation.

Run `npm run integration:ecom` after building with the same preview setting. It uses a temporary workspace and a simulated Supabase response, exercising publication, checkout, cancellations and recovery without touching live records.

## Search visibility

The connected store at `https://www.apexrelaysports.com` allows search engines to crawl and index public pages when `APEX_ORIGIN` matches that URL and `APEX_ECOM_STORE_ID` is configured. Use the linked server credential and required mode as described above. Search eligibility does not enable live payments or Google Merchant Center. The Windows launcher also mirrors the production metadata in a linked local preview. Loopback itself is unreachable by public crawlers.

The sitemap lists public content, collection pages, each model's main URL and its images. SKU links point to the parent model as canonical. Staff, order, cart, checkout, return requests, search results and comparison pages stay out of the sitemap. Filter states use noindex and link back to the main collection. Staff can still sign in directly at `/admin`.

Run `npm run check:indexing` after a build to check the entire imported catalog in an isolated server with simulated active ECOM data. The check uses the canonical domain in metadata and tests HTML, HTTP headers, internal links, policies, offer data and the private routes. Run `npm run check:live` to crawl the published sitemap with the same checks against the production domain. Run `bash deploy/namecheap.sh verify` from the release checkout on the VPS after deploying to verify the public responses.

## Catalog and publication

The starter inventory, stock, prices, names, model codes, fit guidance and generated imagery are unverified. No approved racing safety credentials are implied. Before commercial use, replace these records with licensed and supplier-confirmed data. The review command is for the existing family and SKU layout. New models require their own records, image mapping and review.

1. Set APEX_ORIGIN to the final HTTPS origin in .env.local and configure APEX_SECRET with a long independent random signing key. Use at least 32 characters. Set separate APEX_ADMIN_KEY, APEX_CATALOG_KEY and APEX_SUPPORT_KEY values as needed. Protect staff access, check proxy headers and configure secure backups and rate limits.
2. Run `npm run catalog:review -- --template`. Copy test-output/review-catalog.json to a private file outside the project. Keep only the complete product families you intend to verify. Include all components in the same batch for sets.
3. Replace each named gallery file under public/gear with licensed photographs. Check that any shared picture paths suit every corresponding item. Replace hero and editorial art and review category and slide copy too. Fill in identifiers, evidence URLs, stock per variant, prices in cents, seller and image rights confirmation, apparel fields, descriptions and metadata. Record expiry dates in UTC.
4. Run `npm run catalog:review -- path/to/reviewed.json`. The validation checks the submitted fields and the image files. It cannot establish legal rights or certify equipment. After reviewing the output, back up the store, make sure there are no pending orders, and append `--apply DIGEST` using the digest from that run. Review the updates before enabling APEX_CATALOG_VERIFIED. Only accepted records with current evidence can appear publicly or take live payments.
5. Complete seller and customer service information, approved shipping and returns, legal text, tax collection, domain and gateway verification. The current information pages describe the checkout settings for review. Update them in the staff panel before release. Ground delivery uses $12.95 or free at $300, express $29.95 and seat freight $149. Check timing and destinations against actual operations. For district taxes or taxable shipping, replace the state rate calculation with an appropriate tax service.
6. Enable APEX_PUBLIC_STORE only with approved inventory on the intended HTTPS domain. Confirm the final HTML, canonical URLs, image URLs, robots rules, sitemap and product markup in production. An unlinked local development database and staging environments default to private indexing settings. Test a purchase, a declined card, a delayed notification and a refund before opening sales.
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
npm run check:indexing
npm run integration
npm run integration:ecom
npm run integration:reviews
npm run e2e
npm run feed
```

The included SEO crawl report covers the packaged baseline. Integration tests use temporary order storage. The Stripe tests use signed local events and stubbed network calls. A live processor payment has not been performed.

## Reviews and product research

Customers can review a product from a paid, delivered order in **Track order** or from the product page on the browser used for checkout. A receipt link lets a buyer open the eligible order on another device during the existing access window. Each purchase allows one review per model. Offline and test orders do not qualify. The store keeps review records in its usual transactional state.

In **Store desk → Reviews**, check for personal information, spam, abuse and irrelevant material. Treat positive and negative ratings equally. A published review contributes to the visible average and structured data. The storefront checks the original purchase again before displaying the review. Refunds and returns can remove eligibility.

Google Product Ratings uses a separate XML source. Leave it disabled until the store and products are verified and the account meets [Google's requirements](https://support.google.com/merchants/answer/14620705). To use scheduled HTTPS fetches, set `APEX_REVIEW_FEED_ENABLED=true` and a dedicated random `APEX_REVIEW_FEED_PASSWORD` of at least 32 characters in the server environment. Use the username `apex-relay` and that password for `/feeds/google/product-reviews.xml`. Keep the password out of URLs. An empty or disabled export returns HTTP 404. No reviews are automatically submitted to Google.

**Store desk → Product research** lets catalog staff and administrators shortlist helmet models from Cycle Gear and RevZilla and export a sourcing worksheet. Retailer prices are observations. Confirm supplier terms, variants, identifiers, image rights, stock and retail prices before creating listings. This research list does not change ECOM or the public catalog.

## Automatic deployment

Pushing to main deploys the store on the Namecheap VPS. GitHub calls https://www.apexrelaysports.com/deploy-hook, which nginx passes to the `apex-relay-webhook` pm2 process on 127.0.0.1:9014. After checking the signature it runs deploy/deploy.sh from the /var/www/apex-relay checkout. That script builds in the same unprivileged sandbox as deploy/namecheap.sh, stages /opt/apex-relay/releases/<commit>-<epoch>, backs up the order database, switches `current` and restarts apex-relay.service. If /api/health does not report a ready ECOM catalog, it switches back to the previous release. It keeps the four newest releases and logs to /var/log/apex-relay-deploy.log. To redeploy the live commit by hand, run `FORCE=1 bash /var/www/apex-relay/deploy/deploy.sh` as root.
