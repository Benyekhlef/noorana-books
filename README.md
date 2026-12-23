# مكتبة نورانا العالمية — Noorana Books

منصة تجارة إلكترونية عالمية ثنائية اللغة (**عربي RTL / إنجليزي LTR**) لبيع:
- **الكتب الإلكترونية العالمية والعربية** (EPUB / PDF)
- **قصص الأطفال العالمية والعربية المصورة**
- **كتب تعلم التلوين للأطفال القابلة للطباعة (A4)**
- **مع تحميل بوستر عالي الدقة (HD Poster) مع كل كتاب** بعد إتمام الدفع عبر **Visa / Mastercard**.

## هيكل المشروع
```text
noorana-books/
├── index.html                  # الواجهة الإنتاجية الكاملة (SEO + Google Fonts + Schema.org)
├── assets/
│   ├── hero-banner.jpg         # صورة الهيرو الرئيسية بدقة عالية
│   ├── posters/                # البوسترات الأصلية عالية الدقة للتحميل والطباعة
│   └── thumbs/                 # نسخ محسّنة لسرعة التحميل
└── server/
    ├── server.js               # خادم Express + Stripe (Visa/Mastercard) + روابط تحميل موقّعة مؤقتة
    ├── package.json
    └── .env.example
```

## الميزات الجاهزة للانتشار العالمي
1. **ثنائية اللغة بالكامل (AR/EN)** مع تبديل تلقائي لاتجاه الصفحة (`RTL` ↔ `LTR`).
2. **دعم 6 عملات عالمية**: `USD ($)`, `EUR (€)`, `GBP (£)`, `SAR (ر.س)`, `AED (د.إ)`, `DZD (د.ج)`.
3. **الدفع قبل التحميل عبر Visa / Mastercard**:
   - تحقق فوري من رقم البطاقة (Luhn) وكشف تلقائي لنوع البطاقة (Visa / Mastercard) وخطوة محاكاة 3D Secure.
   - خادم جاهز للربط المباشر بـ **Stripe PaymentIntents** و **Webhooks** مع حماية ملفات الكتب والبوسترات بروابط HMAC موقّعة ومؤقتة.
4. **مرسم تلوين تفاعلي مباشر** داخل الموقع مع إمكانية تحميل لوحة الطفل بصيغة `PNG`.
5. **أكواد خصم تفاعلية**: `WELCOME20` (20%)، `KIDS15` (15%)، `BUNDLE25` (25% للباقة الكاملة).

## التشغيل المحلي والربط الإنتاجي
```bash
cd server
cp .env.example .env
npm install
npm start
# ثم افتح http://localhost:3000
```

للانتقال إلى الدفع الحقيقي عالمياً:
1. ارفع مجلد `server/` على **Render** (باستخدام ملف `render.yaml` الجاهز) أو **Railway / VPS** (باستخدام `server/Dockerfile`).
2. ضع `STRIPE_SECRET_KEY` و `STRIPE_WEBHOOK_SECRET` داخل متغيرات البيئة في منصة الاستضافة (ولا تضعها أبداً داخل GitHub أو الواجهة الأمامية).
3. فعّل Webhook في Stripe على المسار `/api/webhooks/stripe` لحدث `payment_intent.succeeded`.
4. ضع رابط الخادم المنشور داخل `window.NOORANA_CONFIG.apiBaseUrl` في `index.html`.
5. **خيارات إضافية لمقيمين في الجزائر**: إذا لم يتوفر حساب Stripe مباشر، يمكنك استخدام **Paddle / Lemon Squeezy** (كتاجر مسجّل عالمي لبطاقات Visa/Mastercard) أو شركة مسجلة في بريطانيا/أمريكا لفتح Stripe، مع إمكانية إضافة **Chargily Pay** لدعم بطاقات `CIB / Edahabia` محلياً.

## ربط نطاق خاص (Custom Domain) مع GitHub Pages
1. اشترِ نطاقاً (مثل `nooranabooks.com`) من Cloudflare أو Namecheap.
2. أضف سجلات `A` التالية لربط النطاق الجذري:
   - `185.199.108.153`
   - `185.199.109.153`
   - `185.199.110.153`
   - `185.199.111.153`
3. أضف سجل `CNAME` للاسم `www` يشير إلى: `benyekhlef.github.io`.
4. من إعدادات المستودع في GitHub: **Settings → Pages → Custom domain**، اكتب نطاقك وفعّل **Enforce HTTPS**.
