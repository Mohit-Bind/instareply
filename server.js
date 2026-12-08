require("dotenv").config();

const express = require("express");
const crypto = require("crypto");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT || 8000);
const events = [];
const MAX_EVENTS = 100;

app.use(express.json({
  verify: (req, res, buf) => { req.rawBody = Buffer.from(buf); }
}));
app.use(express.static(path.join(__dirname, "public")));

function addEvent(type, details) {
  events.unshift({
    id: crypto.randomUUID(),
    time: new Date().toISOString(),
    type,
    details
  });
  if (events.length > MAX_EVENTS) events.length = MAX_EVENTS;
}

function safeEqual(a, b) {
  const aa = Buffer.from(String(a || ""));
  const bb = Buffer.from(String(b || ""));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

function verifyMetaSignature(req) {
  const secret = process.env.META_APP_SECRET;
  if (!secret) return true; // Local setup mode; configure app secret before production.
  const signature = req.get("x-hub-signature-256") || "";
  if (!signature.startsWith("sha256=") || !req.rawBody) return false;
  const expected = "sha256=" + crypto
    .createHmac("sha256", secret)
    .update(req.rawBody)
    .digest("hex");
  return safeEqual(signature, expected);
}

// Meta webhook verification (GET)
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" &&
      safeEqual(token, process.env.VERIFY_TOKEN) &&
      process.env.VERIFY_TOKEN &&
      process.env.VERIFY_TOKEN !== "replace-with-a-long-random-secret") {
    return res.status(200).send(String(challenge || ""));
  }
  return res.sendStatus(403);
});

// Receive Instagram webhook events (POST)
app.post("/webhook", (req, res) => {
  if (!verifyMetaSignature(req)) return res.sendStatus(403);

  // Acknowledge quickly; Meta expects a fast 2xx response.
  res.sendStatus(200);

  const body = req.body || {};
  addEvent("webhook_received", {
    object: body.object || "unknown",
    entryCount: Array.isArray(body.entry) ? body.entry.length : 0
  });

  if (body.object !== "instagram" || !Array.isArray(body.entry)) return;

  for (const entry of body.entry) {
    for (const change of (entry.changes || [])) {
      if (change.field === "comments") {
        const value = change.value || {};
        const text = String(value.text || "");
        const keyword = String(process.env.TRIGGER_KEYWORD || "LINK").trim().toLowerCase();
        const matched = text.toLowerCase().includes(keyword);
        addEvent("comment", {
          text,
          commentId: value.id || null,
          mediaId: value.media?.id || value.media_id || null,
          username: value.from?.username || null,
          keywordMatched: matched,
          action: matched
            ? (String(process.env.DRY_RUN).toLowerCase() === "false"
              ? "Keyword matched; sending is not enabled in this starter."
              : "Keyword matched; dry-run only.")
            : "Keyword not matched."
        });
      } else {
        addEvent("instagram_" + change.field, change.value || {});
      }
    }

    for (const messaging of (entry.messaging || [])) {
      addEvent("message", {
        senderId: messaging.sender?.id || null,
        recipientId: messaging.recipient?.id || null,
        text: messaging.message?.text || null,
        postback: messaging.postback?.payload || null
      });
    }
  }
});

app.get("/api/status", (req, res) => {
  res.json({
    ok: true,
    app: "InstaReply",
    dryRun: String(process.env.DRY_RUN || "true").toLowerCase() !== "false",
    configured: {
      verifyToken: Boolean(process.env.VERIFY_TOKEN &&
        process.env.VERIFY_TOKEN !== "replace-with-a-long-random-secret"),
      appSecret: Boolean(process.env.META_APP_SECRET),
      accessToken: Boolean(process.env.INSTAGRAM_ACCESS_TOKEN),
      instagramAccountId: Boolean(process.env.INSTAGRAM_ACCOUNT_ID)
    },
    webhookPath: "/webhook",
    events: events.length
  });
});

app.get("/api/events", (req, res) => res.json(events));

app.get("/health", (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`InstaReply running at http://localhost:${PORT}`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/webhook`);
  console.log("Safe mode is enabled unless DRY_RUN=false.");
});
