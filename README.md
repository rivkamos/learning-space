# מרחב למידה

אתר (למחשב בלבד, ללא תמיכה בטלפון) למערכת השעות, המטלות, החומרים והצ'אט של קבוצת לימוד. React, ‏Express, ‏Supabase, ‏Vercel.

## הרצה מקומית
נדרשים Node 22.9 ומעלה ו-PostgreSQL.

```bash
npm install
cp .env.example .env        # ולמלא ערכים
npm run db:migrate
ADMIN_PASSWORD='<סיסמה>' npm run create-admin -- admin@example.com   # מנהלת המערכת
npm run dev                 # http://localhost:5173
```

בלי Supabase: להגדיר ב-`.env` את `AUTH_PROVIDER=local`.

## שליחת מייל עם Brevo (לשלב הבא)
**כרגע לא נשלחים מיילים:** מי שמוסיפה משתמשת בוחרת לה סיסמה ומוסרת לה אותה. ההוראות כאן ישמשו כשתתווסף שליחת מייל.

ההגדרה נעשית ב-Supabase. אין מפתחות בריפו ואין צורך בשינוי קוד.

1. ב-Brevo: לפתוח חשבון, ולאמת כתובת שולחת (Senders). כדאי דומיין משלכן: כתובת Gmail תוחלף ב-`@brevosend.com` ועלולה להגיע לספאם.
2. ב-Brevo: ‏Settings → SMTP & API. להעתיק את ה-Login וליצור SMTP key (לא API key).
3. ב-Supabase: ‏Authentication → SMTP, להפעיל Custom SMTP: ‏Host `smtp-relay.brevo.com`, ‏Port `587`, ‏Username = ה-Login, ‏Password = ה-SMTP key, ‏Sender = הכתובת שאומתה.
4. ב-Supabase: ‏Authentication → Email Templates. להדביק את `supabase/templates/invite.html` תחת Invite user, ואת `supabase/templates/recovery.html` תחת Reset password.
5. ב-Supabase: ‏Authentication → Rate Limits, להעלות את מכסת המיילים לשעה (התוכנית החינמית של Brevo: עד 300 ביום).

## עדכון אתר קיים
אחרי משיכת קוד חדש יש להריץ `npm run db:migrate` מול מסד הנתונים.

## בדיקות
`npm test`, עם `TEST_DATABASE_URL` שמצביע על מסד **זמני** (הבדיקות מוחקות את הסכמה `public`).

## התקנה ב-Supabase וב-Vercel
1. ליצור פרויקט Supabase, ולהריץ `npm run db:migrate` עם ה-`DATABASE_URL` שלו.
2. Authentication: לבטל הרשמה עצמית.
3. Realtime → Settings: לבטל "Allow public access", כדי שרק ערוצים פרטיים יעבדו.
4. ב-Vercel לחבר את הריפו ולהגדיר: `DATABASE_URL` (כתובת ה-Transaction pooler), ‏`SUPABASE_URL`, ‏`SUPABASE_ANON_KEY`, ‏`SUPABASE_SERVICE_ROLE_KEY`, ‏`APP_URL`, ומומלץ גם `DATABASE_CA_CERT`.
5. ליצור את מנהלת המערכת עם `npm run create-admin`.
6. לבדוק: `/status` מציג שרת ומסד זמינים; משתמשת חדשה מצליחה להיכנס עם הסיסמה שנבחרה לה; הודעות צ'אט ומחיקתן מופיעות בזמן אמת בשני דפדפנים.
