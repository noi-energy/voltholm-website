# voltholm-leads

Contact form endpoint for voltholm.com. Cloud Run service `voltholm-leads` (project `joinnoi`, us-central1).
The estimate form posts JSON to `/lead`. The service validates it, rate-limits (5 per IP per 10 minutes),
accepts only voltholm.com origins and puts one lead note in the `SENDER` mailbox inbox (unread, addressed to `RECIPIENTS`) through the Gmail API.
hello@voltholm.com is an alias of daniel@greatweek.com, so a sent copy would only land in Sent; `MODE=insert` (default) avoids that. `MODE=send` sends normally.

Gmail auth has no key file. The service account `voltholm-leads@joinnoi.iam.gserviceaccount.com` signs a JWT with
the IAM Credentials API and uses Workspace domain-wide delegation (greatweek.com admin, scope
`https://www.googleapis.com/auth/gmail.insert` for MODE=insert, `gmail.send` for MODE=send) to send as `SENDER`. `SENDER` must be a real user, not an alias.

Env: `SA_EMAIL`, `SENDER` (daniel@greatweek.com), `RECIPIENTS` (hello@voltholm.com), optional `ALLOWED_ORIGINS`, `DRY_RUN=1`.

Deploy (not part of the site workflow):

    gcloud run deploy voltholm-leads --project joinnoi --region us-central1 --source leads --quiet
