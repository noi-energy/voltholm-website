# Voltholm website (voltholm.com)

Static site for Voltholm, a NOI Energy Inc. company: behind-the-meter battery storage (BESS) and Battery-as-a-Service for commercial, industrial and multifamily properties. Legacy utility grid services copy lives at `/utilities/`. Pages are plain HTML in `site/` (one folder per page); shared look is in `styles.css` (`vh-*` classes).

## Where it lives
- Source: `site/` in this folder, pushed to PUBLIC repo github.com/noi-energy/voltholm-website (branch main). The bucket was the source of truth until November 28, 2026.
- Hosting: GCS bucket `gs://noi-voltholm-site`, GCP project `joinnoi`.
- Served by the shared NOI load balancer: url-map `noi-website-https`, backend bucket `voltholm-backend`, IP `8.232.59.134` (also serves noi.ventures, heynoi.com, noisolar.com, fambes.com, greatweek.com). Do not change the shared url-map or cert map without asking.
- TLS: Certificate Manager cert `voltholm-cert` in map `noi-website-certmap`.
- `www.voltholm.com` redirects to the apex.
- DNS: Hostinger (dns-parking.com nameservers).

## Working on it
- Preview locally: `python3 -m http.server 8080 -d site` (or the `voltholm-site` launch config).
- Deploy: every push to `main` that touches `site/`, `deploy.sh` or the workflow auto-deploys via GitHub Actions (`.github/workflows/deploy.yml`). So merging to main is publishing: only merge when asked.
- `main` is protected (ruleset "Protect main"): no direct pushes, no force pushes, no deletion, no bypass. Work on a branch and open a pull request (0 approvals required); merging deploys.
- The repo is public: never commit secrets, client data or anything confidential.
- Contact form: posts to Cloud Run service `voltholm-leads` (source in `leads/`, see its README). Emails hello@voltholm.com. Deployed separately with gcloud, not by the site workflow.
- Manual: `./deploy.sh` is a dry run; `./deploy.sh --go` publishes from this Mac.
- CI auth: keyless Workload Identity Federation. Pool `github`, provider `noi-energy` (only the noi-energy org), service account `voltholm-deployer@joinnoi.iam.gserviceaccount.com` with objectAdmin on this bucket only, usable only from `refs/heads/main` of noi-energy/voltholm-website.
- Cache: HTML 5 min; CSS, JS and fonts 1 year (immutable); other files 1 day. deploy.sh rewrites `?v=` on CSS/JS links in a staging copy from a content hash, so CSS/JS edits reach visitors without manual bumps. A changed font must get a new file name.
- Brand: follow the `noi-design` skill for look and tone. No em-dashes.
