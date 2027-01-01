# Supabase hardening — deployment gate

## Status
This branch is NOT ready to deploy against the live database. The reviewed SQL is a standalone candidate, **not an applied migration**. AfriOne Test is paused and no development branch exists. Production data has not been edited.

## Stage 1 (in this branch)
- KYC object keys, private bucket and ownership, signed administrator links; separate public profile photos; validation of mandatory documents and errors.
- Existing legacy public document URLs are recognized by the authorized signing API. Audit counted one avatar in the KYC bucket and two CNI front references to a profile photo. Reverify those records individually; do not overwrite or delete files automatically. Migrate the avatar through the Storage API, with explicit confirmation of the correct file.
- Wallets: zero-balance creation by owner only, no client balance modification; legacy credit RPC restricted. Internal pricing view uses invoker and is restricted.
- Deny public RPC calls to privileged trigger functions; original public demo RPC is intentionally retained until product review.
- Atomic mission + diagnostic creation through server-only RPC. Must apply SQL on test DB before testing this branch. No fallback to separate writes.
- 27 candidate FK indexes from catalogue review; confirm execution plans and advisory result after application.

## Stage 2 required before production approval
- Move private proof-of-work and diagnostic images out of public portfolio via Storage API; use signed object access for mission participants. Validate upload, download, legacy references and cleanup. Public portfolio and avatars must remain separate.
- Remove public contact-column exposure from users. Replace browser full-profile reads with explicit public projections and authenticated own-profile API; audit all consumers before revoking grants. Do not blanket-revoke current access before migration.
- KYC existing erroneous references need human review, not automatic approvals.
- Review remaining SECURITY DEFINER business functions and search paths individually, tighten RLS policy overlaps and auth initialization plans, and verify password breach protection in Supabase Auth configuration.
- Investigate 12 Jèko checkout errors and five pending records; reconcile with provider sandbox, never simulate financial settlement.
- Validate API schema for photos, payload sizes, rate limits, atomicity and retry idempotency; verify retention and consent for third-party AI and financial providers.

## Deployment checklist
1. Restore or provision an authorized isolated database. Compare schema and migrations to active project, populate synthetic rows only.
2. Run Supabase migration new to register the reviewed candidate SQL, then apply on test and run advisors.
3. Test anon, client, artisan, admin: no cross-user KYC/object access; own KYC uploads and admin signed links work; no wallet balance changes via client; mission/diagnostic writes roll back together; KYC status cannot be self-approved; replay and concurrency controls work.
4. Test client, artisan, admin and payment webhooks, including wrong signatures, repeats, and boundary values. Review Vercel environment isolation before preview deployment.
5. Present results and get explicit owner validation before applying to the active database or merging to main. Back up, verify rollback and run post-deployment checks. 
