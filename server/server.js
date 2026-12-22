/**
 * Noorana Books — Global Visa / Mastercard Checkout & Signed Downloads Backend
 * Ready for Stripe (Visa, Mastercard, Apple Pay, Google Pay in 135+ currencies).
 */
require("dotenv").config();
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const Stripe = require("stripe");

const app = express();
const PORT = process.env.PORT || 3000;
const SIGNING_SECRET = process.env.DOWNLOAD_SIGNING_SECRET || "dev-only-secret-change-in-production";
const stripe = process.env.STRIPE_SECRET_KEY ? Stripe(process.env.STRIPE_SECRET_KEY) : null;

// Authoritative server-side catalog (prevents client price tampering)
const CATALOG = {
  "arabic-horizons":  { priceUSD: 9.99, poster: "posters/arabic-horizons.jpg", title: "Horizons of Modern Arabic Thought" },
  "arabian-nights":   { priceUSD: 7.99, poster: "posters/arabian-nights.jpg",  title: "One Thousand and One Nights" },
  "alice-wonderland": { priceUSD: 6.99, poster: "posters/alice-wonderland.jpg",title: "Alice's Adventures in Wonderland" },
  "lantern-boat":     { priceUSD: 5.99, poster: "posters/lantern-boat.jpg",    title: "The Lantern Boat Adventures" },
  "around-world":     { priceUSD: 6.49, poster: "posters/around-world.svg",    title: "Around the World in 80 Days (Junior)" },
  "kalila-fables":    { priceUSD: 5.49, poster: "posters/kalila-fables.svg",   title: "Kalila & Dimna Illustrated Fables" },
  "magic-coloring":   { priceUSD: 4.99, poster: "posters/magic-coloring.jpg",  title: "Magic Coloring World" },
  "abc-coloring":     { priceUSD: 4.49, poster: "posters/abc-coloring.svg",    title: "Bilingual Arabic & ABC Letters Coloring" },
  "ocean-space":      { priceUSD: 4.99, poster: "posters/ocean-space-coloring.svg", title: "Ocean & Space Explorers Coloring" }
};

const PROMO_DISCOUNTS = {
  WELCOME20: 0.20,
  KIDS15: 0.15,
  BUNDLE25: 0.25
};

const CURRENCY_RATES = { USD: 1, EUR: 0.92, GBP: 0.79, SAR: 3.75, AED: 3.67, DZD: 135 };

function signDownloadToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SIGNING_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyDownloadToken(token) {
  const [data, sig] = (token || "").split(".");
  if (!data || !sig) return null;
  const expected = crypto.createHmac("sha256", SIGNING_SECRET).update(data).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  if (Date.now() > parsed.exp) return null;
  return parsed;
}

// Stripe webhook must receive raw body before express.json()
app.post("/api/webhooks/stripe", express.raw({ type: "application/json" }), (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(400).send("Stripe webhook not configured.");
  }
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
  if (event.type === "payment_intent.succeeded") {
    const intent = event.data.object;
    console.log("Payment confirmed:", intent.id, intent.metadata);
    // Persist unlocked order & email signed download links to intent.receipt_email here
  }
  res.json({ received: true });
});

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "*" }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "..")));

/**
 * POST /api/create-payment-intent
 * Calculates authoritative server total, creates a Visa/Mastercard Stripe PaymentIntent.
 */
app.post("/api/create-payment-intent", async (req, res) => {
  try {
    const { items = [], currency = "USD", promoCode = "", email = "" } = req.body;
    const validIds = [...new Set(items.filter(id => CATALOG[id]))];
    if (validIds.length === 0) {
      return res.status(400).json({ error: "Cart contains no valid items." });
    }
    const curr = CURRENCY_RATES[currency] ? currency : "USD";
    const subtotalUSD = validIds.reduce((sum, id) => sum + CATALOG[id].priceUSD, 0);
    const discountPct = PROMO_DISCOUNTS[(promoCode || "").toUpperCase()] || 0;
    const totalUSD = Math.max(0.5, subtotalUSD * (1 - discountPct));
    const amountMinor = Math.round(totalUSD * CURRENCY_RATES[curr] * 100);

    if (!stripe) {
      // Sandbox fallback when Stripe keys aren't set yet
      const orderId = "NB-DEMO-" + Date.now().toString().slice(-6);
      const downloads = validIds.map(id => ({
        bookId: id,
        title: CATALOG[id].title,
        posterUrl: `/api/download/${signDownloadToken({ bookId: id, kind: "poster", orderId, exp: Date.now() + 86400_000 })}`
      }));
      return res.json({ mode: "sandbox", orderId, currency: curr, amountMinor, downloads });
    }

    const intent = await stripe.paymentIntents.create({
      amount: amountMinor,
      currency: curr.toLowerCase(),
      payment_method_types: ["card"], // Visa & Mastercard
      receipt_email: email || undefined,
      metadata: { items: validIds.join(","), promoCode: promoCode || "" }
    });

    res.json({ mode: "live", clientSecret: intent.client_secret, currency: curr, amountMinor });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/download/:token
 * Serves purchased HD poster or digital book only with a valid non-expired HMAC token.
 */
app.get("/api/download/:token", (req, res) => {
  const payload = verifyDownloadToken(req.params.token);
  if (!payload || !CATALOG[payload.bookId]) {
    return res.status(403).json({ error: "Invalid or expired download link. Payment required." });
  }
  const entry = CATALOG[payload.bookId];
  const filePath = path.join(__dirname, "..", "assets", entry.poster);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Asset not found." });
  }
  res.download(filePath, `${payload.bookId}-poster${path.extname(filePath)}`);
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", stripeConfigured: Boolean(stripe), books: Object.keys(CATALOG).length });
});

app.listen(PORT, () => {
  console.log(`Noorana Books server running on http://localhost:${PORT}`);
});
