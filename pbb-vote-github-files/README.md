# PBB fan vote: setup guide

A fan vote page with two separate save votes, Kapamilya and Kapuso. Fans sign in with Google, vote once in each, and everyone sees the live count and percentage for every nominee.

**Live site:** hosted on Netlify. Once Netlify is linked to this GitHub repository, any change saved to the `main` branch (photos, names, closing time in `public/config.js`) goes live automatically in about a minute. `netlify.toml` tells Netlify to publish the `public` folder; there is no build step.

**Database rules:** `firestore.rules` is not deployed by Netlify. After changing it, paste it into Firebase console → Firestore Database → Rules → Publish.

**Files**

- `public/config.js`: the only file you normally edit (title, closing time, housemates, photos, Firebase keys)
- `public/photos/`: put housemate photos here
- `public/index.html`, `public/app.js`: the page
- `firestore.rules`: the database rules that enforce one vote per Google account
- `firebase.json`: hosting settings

Until you paste your Firebase keys, the page runs in **demo mode** (sample numbers, votes saved only in your own browser), so you can check how it looks first.

## 1. Housemates, photos and the two votes

The page has two separate votes, **Kapamilya** (Primo, Daniela, Race) and **Kapuso** (Bela, Lexi, Ronnie). Every Google account gets one vote in each.

The photos in `public/photos/` were cropped from the small screenshots you sent, so they look soft on big screens. For sharper cards, replace them with bigger photos using the same file names (portrait, about 800×1000 px, under 300 KB each).

To change nominees later, edit `polls` in `public/config.js`. Poll and candidate `id`s must be lowercase letters, numbers and dashes, with no underscores, and must not change once voting starts. Copy the same ids into `choices()` in `firestore.rules`. Set `subtitle`, `question` and `closesAt` (Philippine time) there too.

## 2. Create the free Firebase project (about 10 minutes)

1. Go to https://console.firebase.google.com and **Add project** (Google Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method → Google → Enable → Save.**
3. **Build → Firestore Database → Create database**, production mode, location `asia-southeast1` (Singapore) for Philippine fans.
4. **Project settings (gear) → Your apps → Web (`</>`)**, register an app, and copy the `firebaseConfig` object into `firebase:` in `public/config.js`.

## 3. Deploy

You need Node.js installed. In a terminal, inside this folder:

```bash
npm install -g firebase-tools
firebase login
firebase use --add            # pick your project
firebase deploy               # uploads the page AND the vote rules
```

Your vote link is printed at the end, like `https://your-project.web.app`. Share that link.

## Running the vote

- **Close voting:** set `votingOpen()` to `return false;` in `firestore.rules` and run `firebase deploy --only firestore:rules`. The page's buttons also hide automatically at `closesAt`.
- **New week, new nominees:** change the candidates (new ids) in both files, then in the Firebase console delete the `polls` collection so everyone can vote again, then `firebase deploy`.
- **See raw numbers:** Firestore console, `polls/kapamilya/tally` and `polls/kapuso/tally` (each nominee has up to 10 counter docs; the page adds them up).

## How "one vote per user" is enforced

- Voting requires Google sign-in. Each Google account gets exactly one vote record per poll (`polls/{poll}/votes/{account id}`), which can be created once and never edited or deleted. A Kapamilya nominee can't be voted for in the Kapuso poll, or the other way around.
- The counter can only go up by exactly 1, and only in the same write that creates that account's vote. Editing the page or calling the database directly can't add extra votes. These rules were tested against the Firebase emulator: 22 of 22 cheating and normal-vote checks behaved correctly.
- Limit to know: someone with several Google accounts can vote once per account. That's the same limit most online fan polls have.

## Tips

- Facebook and Messenger's in-app browser often blocks Google sign-in. Tell fans to tap the "…" menu and choose **Open in browser** if the sign-in button does nothing.
- Cost: Firebase's free Spark plan covers 50,000 reads and 20,000 writes a day. Each vote is 2 writes, and because counts are live, each vote also costs 1 read for every person who has the page open at that moment. A small fan group fits the free plan; if the link goes viral (for example 500 people watching while 5,000 votes come in is about 2.5 million reads), switch to the pay-as-you-go Blaze plan and set a budget alert. At Google's current Singapore prices that is still only a few US dollars; check https://firebase.google.com/pricing for exact rates.
- Keep the "unofficial fan poll" disclaimer so it isn't mistaken for the official PBB vote.
