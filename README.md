# AI Faculty Fellows Network: setup

You do not need to code. Do these in order. Each step is small.

## 1. Buy the domain (about $8.48 the first year, $14.48 after)
At Namecheap, buy **aifellowsnetwork.org**. Skip the extras they offer at checkout.

## 2. Make the free accounts
- **GitHub** (github.com): hosts the site, free.
- **Firebase** (console.firebase.google.com): runs the discussion board. Free. Sign in with susaneveray@gmail.com. Step 3 below walks through it.
- **MailerLite** (mailerlite.com): the newsletter. Turn on double opt-in so people confirm their address.
- **Zoom**: use your own account and set up registration for each chat.

## 3. Set up the discussion board (Firebase, free)
The board lives on your own pages. Firebase stores the posts and sign-ins. Stay on the free "Spark" plan. Never add a billing account, and you cannot be charged.
1. At console.firebase.google.com, click Create a project. Name it `aifellowsnetwork`. Turn Google Analytics off.
2. In the left menu, open Build, then Authentication, then Get started. Under Sign-in method, turn on **Email/Password** (the first switch only, not "Email link"). Save.
3. Build, then Firestore Database, then Create database. Pick the location closest to you (us-east1 is fine) and start in **production mode**.
4. In Firestore, open the **Rules** tab. Delete what is there, paste in the whole of `firestore.rules` from this folder, and click Publish.
5. Click the gear next to Project Overview, then Project settings. Under "Your apps," click the web icon `</>`, name the app `site`, and register it. Copy the four values it shows (`apiKey`, `authDomain`, `projectId`, `appId`) into `site-config.js` under `firebase`. These values are safe to be public. The rules protect the data.
6. Back in Authentication, open Settings, then Authorized domains. Add `aifellowsnetwork.org` and `www.aifellowsnetwork.org`.
7. Open the board on your site and join with susaneveray@gmail.com. Confirm your email from the message Firebase sends (check spam). You are now the admin. An **Admin** link appears at the top of the board.

How joining works: a visitor makes an account with their name, college and email. You get an email at your Gmail with their details. Open the board, choose Admin, and press Approve. Until then they can read but not post. The first time anyone joins, FormSubmit sends you a one-time message asking you to activate it. Click the link in it, or you will not get join emails. If a join email ever fails to arrive, the Admin page still lists everyone waiting.

## 4. Put the site on GitHub Pages
1. In GitHub, make a new public repository named `aifellowsnetwork`.
2. Upload every file in this folder (drag them into the repository page).
3. Go to Settings, then Pages. Under Source, pick "Deploy from a branch," branch `main`, folder `/ (root)`. Save.
4. Under "Custom domain," type `aifellowsnetwork.org` and save. Tick "Enforce HTTPS" once it lets you.
5. At Namecheap, open Domain List, then Manage, then Advanced DNS. Add four A records with host `@` pointing to:
   185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153
   and one CNAME record with host `www` pointing to `YOUR-GITHUB-USERNAME.github.io`.
   GitHub's Pages help page lists these addresses; check them there too, since they can change.
6. Wait up to a few hours. Then the site loads at your domain.

## 5. Fill in `site-config.js`
Open it on GitHub (click the file, then the pencil icon). Paste in:
- `firebase`: the four values from step 3. `adminEmail` is already set to your Gmail. If you change it, change the email in `firestore.rules` too and republish the rules.
- `contactEmail`: where questions should go.
- `newsletterAction`: in MailerLite, go to Forms, then Embedded forms, build a form with one email field, and copy the `action` address out of the code it gives you (it starts with `https://assets.mailerlite.com/`). **Test it with your own address before you announce anything.**
- `zoomRegisterUrl` and `nextChat`: fill these in when you schedule the first chat.

Anything left empty shows as "coming soon," so nothing looks broken while you work through this.

## 6. Monthly updates
- New chat: edit `nextChat` and `zoomRegisterUrl` in `site-config.js`.
- New newsletter issue: add a line to `issues` in the same file.
- New resource: copy a block in `resources-data.js`.
Or ask Claude to make the change and paste in the new file.

## Check before you launch
- The 16 starter resources in `resources-data.js` were checked against each source when I built the list. Links and programs change, so click through them once before launch and cut any you don't want.
- Read every page once as a visitor would.
- Sign up for the newsletter with a second email address and make sure the confirmation arrives.
- On the board, join with a second email address. Check that the join email reaches you, approve the account in Admin, then post a topic and a reply from it.
- Try "Forgot your password?" once.
- To see the board with fake data before Firebase is set up, add `?demo=1` to the end of the community page address.

## Limits to know about
- The free Firebase plan allows 50,000 reads a day. A board for under 100 members will use a small fraction of that.
- Firebase cannot email you by itself, which is why join requests go through FormSubmit. Free FormSubmit has no stated monthly cap for light use, but it is a third-party service. If it ever stops, the Admin page still shows waiting members.
- There is no notification email when someone replies to a post. People check the board, and the newsletter can point to hot threads.
