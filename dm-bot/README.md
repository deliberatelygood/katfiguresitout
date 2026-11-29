# Kat's own comment-to-DM bot (draft, 29 Nov 2026)

Built by Claude after @samdespomarketing's Reel. Tested with fake Instagram calls only; not live yet.

## What it does
1. Someone comments a keyword (GUIDE, BRAIN, ...) on any post or trial Reel.
2. They get a DM with a button ("Send me the guide").
3. They tap it. If they follow @katfiguresitout they get the link. If not, they're asked to follow first and tap again.
Keywords, messages and links live in `keywords.json` (one place to add a new keyword).

Not in this first version: the "one reminder if they don't open it" (needs a small database + a daily timer). Can be added later.

## Two flows
- Default: the first DM has the link right away (`direct` text in keywords.json). Works now, next to ManyChat.
- `FLOW=button` (Vercel setting): DM with a button, then a follow check, then the link. On 29 Nov the button taps never reached the bot (unknown why, maybe app still in development). Try again after Meta's review.

## Files
- `api/webhook.js` : the bot (one Vercel function, no extra packages)
- `keywords.json` : keywords, messages, links
- `package.json`

## Meta's newer "Unified login" setup (29 Nov 2026)
New Meta apps can't use "API setup with Instagram login" any more. They use Unified login: a business portfolio, a configuration with the Instagram account, and a system-user token that never expires. The bot defaults to graph.facebook.com for this.
Vercel settings: IG_USER_ID = Instagram account ID, IG_TOKEN = system-user token, APP_SECRET = the app's App secret (App settings > Basic), VERIFY_TOKEN = any word. Optional: SEND_FROM_ID = Facebook Page ID if sends fail with the Instagram ID; GRAPH_BASE = https://graph.instagram.com/v21.0 for old Instagram-login apps.

## What kat sets up (about 1 hour, steps to be written as a bestie guide once kat says go)
1. Meta for Developers: create an app, add "Instagram API with Instagram login", connect @katfiguresitout, get the access token.
2. Vercel (free): import this folder from GitHub, add 4 settings: IG_USER_ID, IG_TOKEN, APP_SECRET, VERIFY_TOKEN.
3. Back in Meta: paste the Vercel link as the webhook, subscribe to `comments` and `messaging_postbacks`.
4. Test with kat's other account (added as a tester on the app).
5. Apply for Meta App Review (instagram_business_manage_comments + instagram_business_manage_messages) so it works for everyone, not just testers. Needs a privacy policy page (can go on bestiekat.deliberatelygood.com) and a short screen recording.
6. Turn the same keyword off in ManyChat so people don't get two DMs.
