// Kat's own comment-to-DM bot (Instagram API with Instagram Login, runs on Vercel).
// Flow: someone comments a KEYWORD -> private reply DM with a button ->
// they tap it -> if they follow @katfiguresitout, send the link; if not, ask them to follow and tap again.
const crypto = require("crypto");
const KEYWORDS = require("../keywords.json");

// Newer Meta apps use "Unified login" (Facebook Login for Business + a system-user token),
// which talks to graph.facebook.com. Older Instagram-login apps can set GRAPH_BASE to
// https://graph.instagram.com/v21.0 instead.
const API = process.env.GRAPH_BASE || "https://graph.facebook.com/v21.0";
const { IG_USER_ID, IG_TOKEN, APP_SECRET, VERIFY_TOKEN } = process.env;
// Who sends the DMs: the Instagram account ID by default. If Meta answers sends with an
// error, set SEND_FROM_ID to the connected Facebook Page ID.
const SEND_FROM_ID = process.env.SEND_FROM_ID || IG_USER_ID;

function readRaw(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

function signatureOk(raw, header) {
  if (!header || !APP_SECRET) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", APP_SECRET).update(raw).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(header);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function findKeyword(text) {
  const words = (text || "").toUpperCase().match(/[A-Z0-9]+/g) || [];
  return Object.keys(KEYWORDS).find((k) => words.includes(k.toUpperCase()));
}

async function send(recipient, message) {
  const res = await fetch(`${API}/${SEND_FROM_ID}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${IG_TOKEN}` },
    body: JSON.stringify({ recipient, message }),
  });
  if (!res.ok) console.error("send failed", res.status, await res.text());
  return res.ok;
}

function buttonMessage(text, title, payload) {
  return {
    attachment: {
      type: "template",
      payload: { template_type: "button", text, buttons: [{ type: "postback", title, payload }] },
    },
  };
}

async function follows(igsid) {
  const res = await fetch(`${API}/${igsid}?fields=is_user_follow_business`, {
    headers: { Authorization: `Bearer ${IG_TOKEN}` },
  });
  if (!res.ok) { console.error("follow check failed", res.status, await res.text()); return false; }
  return (await res.json()).is_user_follow_business === true;
}

async function onComment(value) {
  if (!value || !value.id) return;
  if (value.from && value.from.id === IG_USER_ID) return; // ignore kat's own comments
  const key = findKeyword(value.text);
  if (!key) return;
  const k = KEYWORDS[key];
  if (process.env.FLOW === "button") {
    // Button + follow check. Needs the button taps (postbacks) to reach the bot.
    await send({ comment_id: value.id }, buttonMessage(k.opener, k.button, `LINK:${key}`));
  } else {
    // Default: send the link straight away in the first DM.
    await send({ comment_id: value.id }, { text: k.direct || `${k.linkText}${k.link}` });
  }
}

async function onPostback(event) {
  const payload = event.postback && event.postback.payload;
  if (!payload || !payload.startsWith("LINK:")) return;
  const key = payload.slice(5);
  const k = KEYWORDS[key];
  if (!k) return;
  const who = { id: event.sender.id };
  if (await follows(event.sender.id)) {
    await send(who, { text: k.linkText + k.link });
  } else {
    await send(who, buttonMessage(
      "Almost there! Follow @katfiguresitout first so my DMs reach you, then tap the button again 💛",
      "I followed!", payload));
  }
}

module.exports = async (req, res) => {
  if (req.method === "GET") {
    const q = req.query || {};
    if (q["hub.mode"] === "subscribe" && q["hub.verify_token"] === VERIFY_TOKEN) {
      return res.status(200).send(q["hub.challenge"]);
    }
    return res.status(403).send("forbidden");
  }
  if (req.method !== "POST") return res.status(405).send("method not allowed");

  const raw = await readRaw(req);
  if (!signatureOk(raw, req.headers["x-hub-signature-256"])) return res.status(401).send("bad signature");

  let body;
  try { body = JSON.parse(raw); } catch { return res.status(400).send("bad json"); }

  const jobs = [];
  for (const entry of body.entry || []) {
    for (const ch of entry.changes || []) if (ch.field === "comments") jobs.push(onComment(ch.value));
    for (const ev of entry.messaging || []) if (ev.postback) jobs.push(onPostback(ev));
  }
  await Promise.allSettled(jobs);
  return res.status(200).send("ok");
};

module.exports._test = { findKeyword, signatureOk };
