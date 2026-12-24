# Deployment

This guide puts the app on **Vercel**, with the database and file storage on one of these:

- **Option A: Supabase** for both the database and file storage (one account, simplest).
- **Option B: Neon** for the database plus **Cloudflare R2** for file storage.

You need accounts on GitHub, Vercel and the services you pick, and this project pushed to a
GitHub repository. Every setting the app reads is listed, with a comment, in
[`.env.example`](../.env.example).

Time needed: about an hour the first time.

> **Vercel plan:** the free Hobby plan is for personal, non-commercial use. If you charge couples
> for invitations, use the Pro plan.

---

## 1. Pick a region

Choose one region for the database, the storage and Vercel's server code, as close to your
guests as possible. For Sri Lanka, **Mumbai** is the closest (Supabase `ap-south-1`, AWS
`ap-south-1`, Vercel `bom1`). Singapore is the next best. Use the same region everywhere: every
page load talks to the database several times.

---

## 2. Create the database

### Option A: Supabase

1. In [supabase.com](https://supabase.com), create a project in your region. Save the database
   password it asks for in your password manager.
2. Open **Connect** (top of the project page). You need two connection strings, each with your
   password filled in:
   - **Transaction pooler** (port `6543`): this is `DATABASE_URL`, used by the app.
   - **Session pooler** (port `5432`): this is `DIRECT_URL`, used only for migrations.
     (The "Direct connection" string also works if your network supports IPv6.)

### Option B: Neon

1. In [neon.tech](https://neon.tech), create a project in your region.
2. On the dashboard, open **Connect** and copy the string twice:
   - With **Connection pooling** on (its host contains `-pooler`): this is `DATABASE_URL`.
   - With pooling off: this is `DIRECT_URL`.

Keep `?sslmode=require` at the end of the Neon strings.

---

## 3. Create the storage bucket

Photos and uploaded music go to the bucket. Browsers upload straight to the bucket, and the
server then checks the file, resizes it and moves it to its final place.

> `STORAGE_PROVIDER=local` does **not** work on Vercel: its servers have no lasting disk.

### Option A: Supabase Storage

1. In the Supabase project, open **Storage → New bucket**, name it `wedding-media` and turn on
   **Public bucket**. Guests' phones load the images directly, without signing in.
2. Optional: in the bucket's settings, set the upload size limit to `10 MB`. The app checks this
   too.
3. From **Project Settings → API**, copy the **Project URL** and the **service_role** key. The
   service_role key is a secret: put it only in Vercel's environment variables.

Settings:

```
STORAGE_PROVIDER=supabase
STORAGE_BUCKET=wedding-media
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role key>
```

Unfinished uploads stay under `tmp/` in the bucket. They are small. Delete that folder from the
Storage page now and then if you like.

### Option B: Cloudflare R2 (or AWS S3)

1. In Cloudflare, open **R2 → Create bucket**, name it `wedding-media` and choose a location hint
   close to your region.
2. **Public access:** in the bucket's **Settings**, connect a custom domain such as
   `media.yourdomain.com`. This is `STORAGE_PUBLIC_URL`. The `r2.dev` address is rate-limited
   and meant for testing only.
3. **CORS:** in **Settings → CORS policy**, add the following. Use your real site address; while
   testing on the `.vercel.app` address, list that one as well.

   ```json
   [
     {
       "AllowedOrigins": ["https://yourdomain.com"],
       "AllowedMethods": ["PUT"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

4. **Clean-up:** in **Settings → Object lifecycle rules**, add a rule that deletes objects with
   the prefix `tmp/` after 1 day.
5. Under **R2 → Manage API tokens**, create a token with **Object Read & Write** for this bucket
   only. Copy the Access Key ID, the Secret Access Key and the S3 endpoint.

Settings:

```
STORAGE_PROVIDER=s3
STORAGE_BUCKET=wedding-media
STORAGE_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
STORAGE_REGION=auto
STORAGE_PUBLIC_URL=https://media.yourdomain.com
STORAGE_ACCESS_KEY=<access key id>
STORAGE_SECRET_KEY=<secret access key>
```

For AWS S3, the endpoint is `https://s3.<region>.amazonaws.com`, the region is your bucket's
(e.g. `ap-south-1`), and the public URL is the bucket or CloudFront address. The CORS and
lifecycle rules are the same.

---

## 4. Shared rate limiting (recommended)

Login, RSVP, open tracking, uploads, export and import are rate-limited. Without Redis, each
Vercel server instance counts on its own, so the limits are much weaker.

1. In [upstash.com](https://upstash.com) (or Vercel → **Storage → Marketplace → Upstash**),
   create a Redis database in your region.
2. Copy the **REST URL** and **REST token** into `UPSTASH_REDIS_REST_URL` and
   `UPSTASH_REDIS_REST_TOKEN`.

## 5. Email for password resets (optional)

If email is not set up, the Super Admin resets passwords from the **Users** page instead. To send
reset emails with [Resend](https://resend.com):

1. Add and verify your domain in Resend.
2. Create an API key.
3. Set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY=<key>` and
   `EMAIL_FROM="Wedding Invitations <no-reply@yourdomain.com>"`.

Any SMTP service also works: `EMAIL_PROVIDER=smtp`, `SMTP_URL=smtp://user:pass@host:587`.

---

## 6. Create the Vercel project

1. In [vercel.com](https://vercel.com), choose **Add New → Project** and import the GitHub
   repository. Vercel detects Next.js. Keep the default build command (`npm run build`, which also
   generates the Prisma client).
2. Before the first deploy, open **Environment Variables** and add the variables below for
   **Production**. Use your `.vercel.app` address for now; step 9 switches to your own domain.

   | Variable                              | Value                                                                  |
   | ------------------------------------- | ---------------------------------------------------------------------- |
   | `DATABASE_URL`                        | pooled connection string (step 2)                                      |
   | `DIRECT_URL`                          | direct connection string (only needed if migrations run on Vercel, §7) |
   | `AUTH_SECRET`                         | a new random value: `npx auth secret` or `openssl rand -base64 32`     |
   | `AUTH_URL`                            | `https://<project>.vercel.app`                                         |
   | `NEXT_PUBLIC_APP_URL`                 | `https://<project>.vercel.app`                                         |
   | `STORAGE_*` / `SUPABASE_*`            | from step 3                                                            |
   | `UPSTASH_REDIS_REST_URL` / `_TOKEN`   | from step 4                                                            |
   | `EMAIL_PROVIDER`, `RESEND_API_KEY`, … | from step 5, or leave out                                              |
   | `WHATSAPP_PROVIDER`                   | `wame`                                                                 |
   | `DEFAULT_COUNTRY_CODE`                | `94`                                                                   |
   | `DEFAULT_TIMEZONE`                    | `Asia/Colombo`                                                         |
   | `GOOGLE_MAPS_EMBED_API_KEY`           | optional                                                               |

   Do **not** add `SEED_ADMIN_PASSWORD` or `NODE_ENV`. The seed runs from your computer, and
   Vercel sets `NODE_ENV` itself.

3. In **Settings → Functions**, set the **Function Region** to the region from step 1 (e.g.
   Mumbai, `bom1`).
4. Deploy. Pages that need the database will fail until steps 7 and 8 are done; that is
   expected.

> `NEXT_PUBLIC_APP_URL` and the storage addresses are built into the app at build time (links,
> security headers). After you change any of them, **redeploy** (Deployments → ⋯ → Redeploy).

---

## 7. Run the database migrations

Migrations create the tables. Run them from your own computer against the production database.
Values typed in the terminal take precedence over `.env.local`.

Git Bash / macOS / Linux:

```bash
DIRECT_URL="<direct connection string>" DATABASE_URL="<pooled connection string>" npm run db:deploy
```

PowerShell:

```powershell
$env:DIRECT_URL="<direct connection string>"; $env:DATABASE_URL="<pooled connection string>"; npm run db:deploy
```

Close that terminal afterwards, so later commands don't touch production by mistake.

Run the same command again whenever an update adds a migration (a new folder in
`prisma/migrations/`), **before** that update is deployed.

**Optional, to automate this:** set Vercel's Build Command to `npm run db:deploy && npm run build`
and add `DIRECT_URL` to the environment variables. Only do this if Preview deployments use a
separate database (give `DATABASE_URL` and `DIRECT_URL` different values for the **Preview**
environment). Otherwise every preview of a branch would change the production tables.

---

## 8. Create the first Super Admin

The seed creates the Super Admin from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, and adds the
built-in music library. Use a real address and a strong password (at least 10 characters). With
`NODE_ENV=production`, the demo accounts couple@ and viewer@example.com are not created.

```bash
DATABASE_URL="<pooled connection string>" NODE_ENV=production \
SEED_ADMIN_EMAIL="you@yourdomain.com" SEED_ADMIN_PASSWORD="<strong password>" \
SEED_DEMO_WEDDING=true npm run db:seed
```

(PowerShell: set each one with `$env:NAME="…";` before `npm run db:seed`.)

`SEED_DEMO_WEDDING=true` also creates the demo wedding "Kasun & Nethmi" (`/i/demo2027`), which is
handy for the checks in step 10. When you are done testing, archive or delete it in the admin
panel, or use `SEED_DEMO_WEDDING=false` from the start.

Running the seed again resets that Super Admin's password to `SEED_ADMIN_PASSWORD` and rebuilds
the demo wedding (if enabled). Nothing else is touched.

The built-in music tracks in `public/music/` are synthesised placeholders. Replace them with
licensed recordings before going live (see `public/music/README.md`).

Sign in at `https://<project>.vercel.app/admin/login` and change the password under **Account**.

---

## 9. Connect your own domain

1. In Vercel, open **Settings → Domains → Add** and enter your domain (e.g. `invite.example.com`
   or `example.com`).
2. At your domain registrar, add the DNS record Vercel shows (usually a `CNAME` to
   `cname.vercel-dns.com` for a subdomain, or an `A` record for the bare domain). HTTPS is set up
   automatically within minutes.
3. Change `AUTH_URL` and `NEXT_PUBLIC_APP_URL` to `https://<your domain>` and **redeploy**.
4. If you use R2/S3, add the new address to the bucket's CORS `AllowedOrigins`.
5. Optional: in **Domains**, redirect the `.vercel.app` address to your domain.

Invitation links are built from `NEXT_PUBLIC_APP_URL`. Set the final domain **before** sending
invitations: links already sent keep pointing at the old address.

---

## 10. Check the deployment

Run through this list on a phone, on mobile data:

- [ ] `/admin/login` signs in; the wedding list loads.
- [ ] Upload a photo in a wedding's setup. It appears in the preview, and the image address
      points at your bucket.
- [ ] Open the demo invitation `https://<domain>/i/demo2027?g=demoguest001`: the envelope opens,
      music plays after the tap, the map loads, and the RSVP saves.
- [ ] The reply shows up on the RSVP dashboard within 30 seconds.
- [ ] **Add to Calendar** opens Google Calendar and downloads the `.ics` file with the right time.
- [ ] Export to Excel downloads a file.
- [ ] Security headers: `curl -sI https://<domain>/admin/login` shows
      `content-security-policy`, `x-frame-options: DENY` and `strict-transport-security`.
- [ ] A wrong address (`/nope`) shows the friendly "We couldn’t find this page".

### Test the WhatsApp link preview

WhatsApp shows the couple's names and a picture under each invitation link. Its servers fetch the
page the first time a link is shared.

1. Send yourself a guest link (e.g. from the **Send** page, or the demo link above) in WhatsApp.
   The preview should show the title and the invitation image. This can take a few seconds.
2. If it does not, check what WhatsApp's servers see with
   [Meta's Sharing Debugger](https://developers.facebook.com/tools/debug/): paste the link and
   look at `og:title` and `og:image`. Common causes:
   - the domain is not live yet or HTTPS is still being issued;
   - `NEXT_PUBLIC_APP_URL` still holds the old address (the image address is built from it);
     fix it and redeploy.
3. WhatsApp **caches** a preview per address. After a fix, press **Scrape Again** in the Sharing
   Debugger, or test with a link you have not shared before (another guest's link).

Preview fetches from WhatsApp, Facebook and similar services do not count as "opened".

---

## Updating

Push to the `main` branch. GitHub Actions runs the checks (`.github/workflows/ci.yml`) and Vercel
deploys. If the update contains a new migration, run step 7 first.

## Backups and after the wedding

- Supabase and Neon keep automatic backups (how far back depends on the plan). Before a big
  change, take a copy: `pg_dump "<direct connection string>" > backup.sql`.
- Uploaded photos live only in the bucket. Download them from the storage dashboard if you want
  your own copy.
- After the event, **Settings → Delete all guest data** removes every guest's name, phone number
  and reply for that wedding (Section 12 of the spec). Archive the wedding to close the invitation
  with a thank-you note.

## Troubleshooting

| Problem                                               | Fix                                                                                                             |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Every page shows "Something went wrong"               | Vercel → Deployments → Logs. Usually `DATABASE_URL` is wrong or the migrations (step 7) have not run.           |
| Sign-in loops back to the login page                  | `AUTH_URL` must match the address in the browser exactly (https, no trailing slash); `AUTH_SECRET` must be set. |
| "Too many attempts" at sign-in                        | The login limit is 5 tries per 15 minutes per address and email. Wait, or reset the password from Users.        |
| Uploads fail with a network error                     | R2/S3 CORS is missing your exact site address; or the Supabase bucket is not public.                            |
| Photos upload but don't show                          | The storage address is missing from the security policy: check `STORAGE_PUBLIC_URL` / `SUPABASE_URL`, redeploy. |
| `prisma migrate deploy` hangs or times out            | `DIRECT_URL` must be the session/direct string, not the transaction pooler.                                     |
| Invitation links point at `localhost` or `vercel.app` | Set `NEXT_PUBLIC_APP_URL` to your domain and redeploy.                                                          |
