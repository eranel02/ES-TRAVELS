# ES TRAVELS

מערכת ניהול לסוכנויות נסיעות: CRM, לידים, הצעות מחיר, הזמנות, ספקים, מעקב תשלומים, מסלולי טיול, פורטל לקוחות, צוות ודוחות. המערכת בנויה כ-SaaS רב-סוכנויות (multi-tenant) מהיום הראשון.

> **סטטוס:** שלב 0 (תכנון) ושלב 1 (תשתית) הושלמו. ראו [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md) לפירוט מדויק של מה עובד ומה עדיין לא.

## מה עובד היום
- הרשמה עם אימות אימייל, התחברות, איפוס סיסמה והתנתקות
- הקמת סביבת עבודה לסוכנות, ותמיכה בכמה סוכנויות למשתמש
- ניהול צוות: הזמנות (קישור חד-פעמי לפי אימייל), שינוי תפקיד, השהיה
- הרשאות לפי תפקיד (בעלים, מנהל, סוכן, כספים), נאכפות במסד הנתונים (RLS)
- הגדרות סוכנות: פרטים, צבעי מותג, מטבע, אזור זמן ושפה
- עברית (ברירת מחדל) ואנגלית, RTL/LTR, מצב כהה, מובייל
- יומן ביקורת לכל שינוי רגיש

## הרצה מקומית
דרישות: Node 20+, Docker (בשביל Supabase המקומי).

```bash
npm install
```
```bash
npm run db:start
```
הפקודה מדפיסה `API_URL` ו-`PUBLISHABLE_KEY`. העתיקו את `.env.example` ל-`.env.local` ומלאו את הערכים:
```bash
cp .env.example .env.local
```
נתוני דמו (אופציונלי, מקומי בלבד). את המפתחות מקבלים מ-`npx supabase status`:
```bash
SUPABASE_SECRET_KEY=<secret> SUPABASE_PUBLISHABLE_KEY=<publishable> npm run seed:dev
```
```bash
npm run dev
```
פתחו את http://localhost:3000. מיילי אימות מקומיים מופיעים ב-Mailpit בכתובת http://127.0.0.1:54324.

## בדיקות
```bash
npm run typecheck && npm run lint && npm run test:unit
```
```bash
TEST_DATABASE_URL="postgres://postgres:postgres@127.0.0.1:54322/postgres" npm run test:db
```
```bash
npm run test:e2e
```
פירוט ב-[`docs/TESTING.md`](docs/TESTING.md).

## תיעוד
| מסמך | תוכן |
| --- | --- |
| [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) | אפיון המוצר |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | ארכיטקטורה ומודל רב-סוכנויות |
| [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) | מודל הנתונים המלא ותרשים קשרים |
| [`docs/PERMISSIONS.md`](docs/PERMISSIONS.md) | הרשאות ותפקידים |
| [`docs/SECURITY.md`](docs/SECURITY.md) | אבטחה ופרטיות, כולל מה חסר לפני ייצור |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | מערכת העיצוב |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | שלבי הפיתוח |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | החלטות ארכיטקטורה |
| [`docs/TESTING.md`](docs/TESTING.md) | בדיקות |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | פריסה, גיבוי ושחזור |
