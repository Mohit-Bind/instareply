# InstaReply — Windows starter

This is a small Node.js starter for your own Instagram automation. It provides:
- a local dashboard
- a Meta webhook verification endpoint (`GET /webhook`)
- an event receiver (`POST /webhook`)
- comment keyword detection (default keyword: `LINK`)
- safe dry-run mode (no messages are sent)

## 1. Install Node.js
Install the current Node.js LTS release from https://nodejs.org/ and reopen Command Prompt.

## 2. Start the app
1. Extract this ZIP.
2. Open the `instareply` folder.
3. Click the address bar in File Explorer, type `cmd`, and press Enter.
4. Run:

   npm install

5. Copy `.env.example` and name the copy `.env`.
6. Open `.env` in Notepad. Set `VERIFY_TOKEN` to a long random phrase. Leave `DRY_RUN=true`.
7. Run:

   npm start

8. Open http://localhost:8000

## 3. Important Meta webhook note
Meta cannot reach `localhost`. To connect the webhook, the app must be deployed to a public HTTPS host or exposed through a secure HTTPS tunnel. Use that public URL plus `/webhook` as the Callback URL in Meta.

Enter the exact same `VERIFY_TOKEN` value in Meta's Verify Token box.

## 4. Before enabling real replies
Do not change `DRY_RUN` to `false` yet. First confirm:
- which Instagram API login product/configuration the Meta app is using
- the exact current API host and supported comment-reply/private-reply endpoints
- required permissions and App Review / Live Mode status
- webhook subscriptions and account authorization

The app currently logs events only. It intentionally does not send Instagram comments or DMs until these are verified. Never share your access token or app secret in chat or commit `.env` to source control.
