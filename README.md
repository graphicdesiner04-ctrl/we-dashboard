# WE Technical Support Dashboard

نظام إدارة الموارد البشرية لفريق الدعم الفني لشركة WE مصر.

---

## متطلبات التشغيل

- Node.js ≥ 18
- npm ≥ 9

---

## تشغيل المشروع (بيئة تطوير)

```bash
# 1. تثبيت الاعتماديات
npm install

# 2. تشغيل السيرفر
npm run dev
```

يفتح التطبيق على: **http://localhost:5174**

### الدخول

كلمات السر مش مكتوبة في المشروع، المخزن بصمة مشفرة بس. لتغيير كلمة سر:

```bash
npm run set-password
```

### البيانات الخاصة

المستودع ده عام. الأرقام القومية والموبايلات والإيميلات وبيانات الشبكة والتقييمات والإجازات موجودة في ملف خاص عند صاحب المشروع: `private/we-dashboard-full-data.json`. المجلد ده مش بيترفع.

على أي جهاز جديد: افتح الموقع، ومن القائمة الجانبية اضغط «استعادة» واختار الملف. بيكمّل الناقص بس، ومش بيغيّر تعديلاتك.

`npm run check-private` بيوقف أي رفع فيه بيانات خاصة.

---

## بناء نسخة الإنتاج

```bash
npm run build
```

الملفات تُولَّد في مجلد `dist/`.

---

## هيكل المشروع

```
src/
├── types/
│   ├── hr.ts          — كل أنواع البيانات (Employee, Branch, Records…)
│   └── auth.ts        — أنواع المصادقة (UserAccount, AuthSession)
├── data/
│   ├── seedData.ts    — بيانات البذر (مصدر الحقيقة للتطوير)
│   ├── seedAuth.ts    — حسابات المديرين
│   └── mockData.ts    — re-export compat shim فقط
├── context/
│   ├── ThemeContext.tsx
│   └── AuthContext.tsx
├── hooks/
│   ├── usePermissions.ts
│   ├── useAnnualLeave.ts
│   └── useAssignments.ts
├── pages/
│   ├── LoginPage.tsx
│   ├── OverviewPage.tsx
│   ├── PermissionsPage.tsx
│   ├── AnnualLeavePage.tsx
│   └── BranchTechnicalPage.tsx
├── components/
│   ├── layout/        — AppLayout, Sidebar, TopBar
│   └── hr/            — Form, Table, KPI, Summary components
└── lib/
    └── storage.ts     — typed localStorage wrapper

prisma/
└── schema.prisma      — Prisma schema جاهز لـ PostgreSQL
```

---

## قاعدة البيانات (مستقبلاً)

```bash
# نسخ ملف البيئة
cp .env.example .env
# تعبئة DATABASE_URL بقاعدة البيانات الفعلية

# تثبيت Prisma
npm install -D prisma
npm install @prisma/client

# تطبيق المخطط
npx prisma migrate dev --name init

# توليد client
npx prisma generate
```

---

## مزامنة بيانات Google Sheet

1. افتح الشيت → File → Share → Anyone with the link → Viewer
2. أرسل الرابط للمطوّر
3. يُحدَّث `src/data/seedData.ts` بالبيانات الفعلية
4. بعد ذلك يمكن الانتقال لـ Prisma seed مباشرةً

---

## الوحدات المتاحة

| الوحدة                   | المسار             | الحالة  |
|--------------------------|--------------------|---------|
| نظرة عامة               | /overview          | ✅ جاهز |
| ساعات الإذن             | /permissions       | ✅ جاهز |
| الإجازة السنوية         | /annual-leave      | ✅ جاهز |
| البنية التقنية للفروع   | /branch-technical  | ✅ جاهز |
| الإجازة المرضية         | /sick-leave        | 🔜 قريباً |
| العمل في الإجازة        | /day-off           | 🔜 قريباً |
| بدلاً من                | /instead-of        | 🔜 قريباً |
| مركز الرفع              | /upload            | 🔜 قريباً |
