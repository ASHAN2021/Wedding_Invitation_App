# Digital Wedding Invitations

A platform for Sri Lankan digital wedding invitations:

- an **admin panel** where couples set up the wedding, add guests and send each guest a personal
  WhatsApp link, then follow replies on an RSVP dashboard;
- an animated, mobile-first **invitation page** in English, Sinhala and Tamil, with an envelope
  to open, music, a countdown, a map, a photo gallery, Add to Calendar and the RSVP form.

One deployment holds many weddings. Roles: Super Admin (everything), Wedding Admin (their own
weddings), Viewer (read-only).

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4 with shadcn/ui, PostgreSQL with
Prisma 7, and Auth.js.

| Document                                         | What it holds                                |
| ------------------------------------------------ | -------------------------------------------- |
| [docs/PROJECT_PROMPT.md](docs/PROJECT_PROMPT.md) | The specification                            |
| [docs/DECISIONS.md](docs/DECISIONS.md)           | Choices made while building, and why         |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)         | Step-by-step guide to putting it on Vercel   |
| [CLAUDE.md](CLAUDE.md)                           | Commands, folder layout and code conventions |

## Set up on your computer

You need:

- **Node.js 22 or newer** ([nodejs.org](https://nodejs.org)).
- **Git**.
- **PostgreSQL.** Docker is optional: `npm run db:local` starts a private PostgreSQL without
  installing anything.

```bash
git clone <repository url>
cd <folder>
npm install
cp .env.example .env.local
```

Open `.env.local` and fill in two values:

- `AUTH_SECRET`: run `npx auth secret` and paste the value, or use any long random text.
- `SEED_ADMIN_PASSWORD`: at least 10 characters. It is the password of every demo account.

The other defaults work as they are for local development: files are stored on disk, and
WhatsApp uses free click-to-send links.

Start the database in its **own terminal** and leave it running:

```bash
npm run db:local          # or: docker compose up -d
```

Then, in another terminal:

```bash
npm run db:migrate        # create the tables
npm run db:seed           # demo accounts and the demo wedding "Kasun & Nethmi"
npm run dev               # http://localhost:3000
```

### Try it

- **Admin panel:** http://localhost:3000/admin. Sign in with any of these, all using your
  `SEED_ADMIN_PASSWORD`:

  | Email                | Role                                   |
  | -------------------- | -------------------------------------- |
  | `admin@example.com`  | Super Admin (the `SEED_ADMIN_EMAIL`)   |
  | `couple@example.com` | Wedding Admin of the demo wedding      |
  | `viewer@example.com` | Viewer of the demo wedding (read-only) |

- **A guest's invitation:** http://localhost:3000/i/demo2027?g=demoguest001
- **The general invitation**, without a guest: http://localhost:3000/i/kasun-nethmi

`npm run db:seed` can be run again at any time. It rebuilds the demo wedding and resets the demo
passwords, and leaves your own weddings alone.

## Everyday commands

| Task                                                   | Command                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| Run the app                                            | `npm run dev`                                                      |
| Type check + lint + unit tests                         | `npm run check`                                                    |
| Format the code                                        | `npm run format`                                                   |
| End-to-end tests (database must be running and seeded) | `npm run test:e2e` (first time: `npx playwright install chromium`) |
| After changing `prisma/schema.prisma`                  | `npm run db:migrate -- --name <what-changed>`                      |
| Browse the database                                    | `npm run db:studio`                                                |
| Start over with an empty database                      | `npm run db:reset`                                                 |

A pre-commit hook formats and lints the files you commit. GitHub Actions
([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs the type check, lint, formatting
check, unit tests and end-to-end tests on every push.

## Good to know

- **Secrets** go only in `.env.local`, which git ignores. When you add a setting, also add it to
  `.env.example` with a comment.
- **Sign-in is limited to 5 tries per 15 minutes.** The end-to-end tests sign in as each demo
  account, so after a few test runs restart `npm run dev` to clear the counter.
- **Windows with Git Bash:** start commands from `cd d:/…` rather than `cd /d/…`. The test setup
  copes with either, but other tools may not.
- **Music:** the tracks in `public/music/` are synthesised placeholders. See
  [public/music/README.md](public/music/README.md) before going live.

## Deploying

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). It covers creating the database and storage on
Supabase (or Neon and Cloudflare R2), Vercel, migrations, the first admin account, a custom domain
and checking the WhatsApp link preview.
