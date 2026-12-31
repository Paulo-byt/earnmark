# Earnmark — put the web app online with Vercel (free)

The app lives in the `web/` folder of the GitHub repo. Vercel builds it from GitHub and gives it a public
`.vercel.app` address. Every later push to `main` updates it automatically.

**Live addresses**

- Main: <https://earnmark-app.vercel.app> (Production domain added in Phase 3; `earnmark.vercel.app` was taken).
- Old, still working: <https://verified-spend-reviews.vercel.app>. Same deployment, same site. Its pages name the
  main address as canonical, and link previews (Open Graph) use the main address.

The GitHub repo was renamed from `verified-spend-reviews` to `earnmark` in Phase 3. Vercel follows the rename
automatically; the existing project kept its old address, and the main address was added next to it.
The main address is set in code in `web/src/lib/copy.ts` (`SITE_URL`); change it there if the domain ever changes.

**No secrets are involved.** The app needs no environment variables: the contract addresses and ABIs are public
and already in `web/src/generated/deployment.ts`. Never add a private key, or anything named like one, to Vercel.
Everything that signs runs in the visitor's own MetaMask.

## Your steps (about 5 minutes)

1. Open <https://vercel.com/signup> and choose **Continue with GitHub**. Sign in with the GitHub account that owns
   `Paulo-byt/earnmark`. Pick the free **Hobby** plan if asked.
2. On the Vercel dashboard, click **Add New…** (top right) → **Project**.
3. Under **Import Git Repository**, find `earnmark` and click **Import**.
   If it is not listed, click **Adjust GitHub App Permissions**, allow Vercel to see that repository, and come back.
4. On the **Configure Project** screen:
   - **Root Directory**: click **Edit**, choose the `web` folder, click **Continue**. *(This is the one setting that matters.)*
   - **Framework Preset**: it should now say **Next.js** by itself. Leave it.
   - **Build and Output Settings**: leave everything as it is.
   - **Environment Variables**: leave empty.
5. Click **Deploy**. Wait about 1–2 minutes until you see the confetti / "Congratulations" screen.
6. Click the preview image or **Continue to Dashboard → Visit**. Copy the address (it ends in `.vercel.app`) and send it to Claude.

## Checking it

- **Incognito**: open the address in a private/incognito window. You should see the agent name, the two scores side by side,
  and "No browser wallet found" or a **Connect MetaMask** button (incognito usually has no extensions).
- **Phone**: open the MetaMask app → the browser tab (globe icon) → type the address. Connect, and the app asks to switch
  to BNB Smart Chain testnet if needed.

## If something goes wrong

- *Build failed* → open the failed deployment, click **Build Logs**, copy the last 20 lines to Claude.
- *404 or a blank page* → Root Directory is probably not `web`: Project → **Settings** → **Build and Deployment** → Root Directory → `web` → Save,
  then **Deployments** → the latest one → **⋯** → **Redeploy**.
