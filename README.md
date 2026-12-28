# TiwanaConnect

Private-access family management software. The source repository is public by owner choice; the application and member data are not public. Phase 00 is a development foundation; sign-in, authenticated administration, genealogy and all other modules are still to be implemented.

## Development workflow

ChatGPT-first development with GitHub-hosted source and Vercel development previews, with optional local Codex handoff. Commit or deploy only with owner approval. No production data or deployment authorized yet. The local setup below is optional.

## Local setup with Codex in VS Code

1. Install Node.js 24 LTS, Git and Visual Studio Code. Install the official OpenAI Codex IDE extension using https://learn.chatgpt.com/docs/ide and sign in with your intended account/workspace.
2. Clone your repository locally and extract the contents of the starter ZIP into the repository root (the folder containing .git). Do not extract into an additional nested folder. Open that root in VS Code. Keep Codex in the local workspace. Review all diffs and push manually unless explicitly authorizing Codex to push.
3. In the VS Code terminal at the root, run `npm ci`. The single lockfile and npm workspaces install both apps. Run the project checks listed below.
4. Create `backend/.env` from `backend/.env.example` on your laptop. In the Neon Console choose the existing **Connect project**, **development** branch and **neondb** database, and copy the pooled URL as DATABASE_URL and direct URL as DIRECT_URL. Never place the actual values in a prompt or Git. Do not use production credentials.
5. IMPORTANT: The initial SQL migration (20261228000000_foundation) was applied to the development branch through the authorized Neon connector because the initial cloud execution environment could not resolve Neon's direct hostname. The biradaris table was verified on development; production was verified empty. The Prisma migration ledger has NOT been initialized. Confirm both URLs point to development. Have Codex inspect the branch schema via read-only Prisma commands and compare with the SQL; do not print URLs or row contents. Once the schema is confirmed and only on this existing development branch, record the already-applied migration using:

   ```sh
   npm exec --workspace backend -- prisma migrate resolve --applied 20261228000000_foundation
   npm exec --workspace backend -- prisma migrate status
   ```

   Do not run resolve on an empty database. For a new empty development database, use `npm run db:migrate:deploy` instead. Never reset production or perform a destructive migration to clear drift. See https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/baselining
6. Set `frontend/.env` using its .env.example. For Android/iOS on a physical phone, use your laptop's LAN address (for example http://192.168.1.100:3000) and a trusted network; for web preview, use http://localhost:3000.
7. Start separate VS Code terminal tabs:
   ```sh
   npm run dev:backend
   ```
   ```sh
   npm run dev:mobile
   ```
   Open http://localhost:3000 for web dashboards. Expo can open a web preview or a compatible mobile development environment. Use the matching Expo SDK when setting up a physical-device development build. The connection button checks /api/v1/health; it reports unavailable until the database is reachable.

## Checks

```sh
npm run db:validate
npm run typecheck
npm run lint
npm test
npm run build
npm run build:mobile:web
```

The code contains no real genealogy data or authentication yet. The portal previews disclose that limitation. Never make sensitive data accessible through unprotected preview routes. UI language and appearance switches are in-memory during Phase 00; persisted preferences and real login belong to Phase 01.

## Project references

- AGENTS.md — standing Codex instructions
- PRODUCT_REQUIREMENTS.md — implementation baseline
- IMPLEMENTATION_PLAN.md — living development plan
- SCREEN_INVENTORY.md — screen coverage and status
- design-tokens.json — single design token source

Keep full private Figma links and original design references separately, outside the public repository; provide them to Codex in a trusted local context when needed.

## Commit and push (with owner authorization)

Inspect git status and diff. Ensure `git check-ignore backend/.env frontend/.env` confirms both are ignored, and no real data or credentials are staged. You can then use the VS Code Source Control panel to commit and push manually.

## Vercel development previews

Link this repository to two separate Vercel projects from the owner-approved account:
- Admin/API: Root Directory `backend`, Next.js framework, Node.js 24, include files outside root directory (shared tokens and workspace lock). The backend build generates the Prisma client, but never runs database migrations.
- Mobile browser preview: Root Directory `frontend`, Other framework, Node.js 24, include files outside root directory. Static Expo web output in `dist`.

The checked-in Vercel config sets install and build commands; keep one repo and lockfile. Configure `DATABASE_URL` as a Vercel Secret on the backend *development preview project only* using the pooled Neon development-branch URL. Prisma's direct URL is only needed for separately authorized migration operations, not this deployment. Set `EXPO_PUBLIC_API_URL` on the mobile preview to the deployed backend HTTPS base URL. Never put credentials in frontend environment variables. Redeploy after changing environment variables. Configure the projects to use the development branch database even if Vercel labels an automatic deployment from main “production”; these are only development preview projects, not a release to family members.

The two initial web previews show a development shell and actual API health status only. No real sign-in, private family records, uploads or governance actions are present. The native app still needs Android/iOS builds and device testing.
