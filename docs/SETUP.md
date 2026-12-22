# تفعيل المزامنة والدخول بجوجل والتنبيهات

البرنامج شغال من غير الخطوات دي، بس بياناته بتفضل على جهاز واحد. بعدها هيتزامن بين الآيفون والكمبيوتر، وهتوصلك التنبيهات والبرنامج مقفول. كله على الخطط المجانية.

## 1. قاعدة البيانات (Supabase)

1. اعمل حساب على supabase.com، واضغط **New project**. اختار أقرب منطقة ليك واحفظ كلمة سر القاعدة.
2. افتح **SQL Editor**، الصق محتوى الملف `supabase/schema.sql`، واضغط **Run**.
3. في نفس المكان شغّل السطر ده بإيميلك، وده اللي بيقفل الدخول عليك أنت بس:
   ```sql
   insert into public.allowed_emails values ('your-email@gmail.com');
   ```
4. من **Project Settings ثم API** انسخ **Project URL** و **Publishable key**.

## 2. الدخول بجوجل

1. في console.cloud.google.com اعمل مشروع، ثم **APIs & Services ثم Credentials ثم Create OAuth client ID** من نوع **Web application**.
2. في **Authorized redirect URIs** حط العنوان اللي Supabase بيعرضه في **Authentication ثم Providers ثم Google** (شكله `https://xxxx.supabase.co/auth/v1/callback`).
3. انسخ الـClient ID والـClient Secret وحطهم في صفحة Google دي في Supabase وفعّلها.
4. في **Authentication ثم URL Configuration** خلي **Site URL** هو `https://faresmuhammed001-art.github.io/fares-os/`.

## 3. ربط البرنامج

عدّل الملف `public/config.json` في المشروع:

```json
{ "supabaseUrl": "https://xxxx.supabase.co", "supabaseKey": "المفتاح الـPublishable", "vapidPublicKey": "" }
```

المفتاح ده معمول عشان يتحط في الموقع. الحماية من قواعد القاعدة اللي في الخطوة 1. **ما تحطش مفتاح الـsecret أو service_role هنا أبدًا.**

## 4. التنبيهات

1. اعمل مفتاحين: `npx web-push generate-vapid-keys`. حط الـPublic في `config.json` في خانة `vapidPublicKey`.
2. انشر الدالة: `npx supabase functions deploy push --no-verify-jwt`
3. في **Edge Functions ثم Secrets** ضيف: `VAPID_PUBLIC_KEY` و `VAPID_PRIVATE_KEY` و `VAPID_SUBJECT` (بالشكل `mailto:إيميلك`) و `CRON_SECRET` (أي نص طويل عشوائي).
4. في **Integrations ثم Cron** اعمل مهمة كل دقيقة (`* * * * *`) من نوع HTTP request على `https://xxxx.supabase.co/functions/v1/push`، وضيف لها الهيدر `x-cron-secret` بنفس النص.
5. على الآيفون: افتح الرابط في Safari، ثم زر المشاركة، ثم **Add to Home Screen**. افتح البرنامج من أيقونته، ومن الإعدادات اضغط **فعّل التنبيهات**. محتاج iOS 16.4 أو أحدث.

## ملاحظات

- الخطة المجانية في Supabase بتوقف المشروع بعد أسبوع من غير استخدام. مهمة التنبيهات اللي بتشتغل كل دقيقة بتخليه شغال.
- الخطة المجانية ما فيهاش نسخ احتياطي تلقائي. خد **نسخة احتياطية كاملة** من الإعدادات كل فترة.
- التسجيلات الصوتية للأفكار بتفضل على الجهاز اللي اتسجلت منه.
