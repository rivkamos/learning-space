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

בלי Supabase: להגדיר ב-`.env` את `AUTH_PROVIDER=local`. קישורי ההצטרפות יודפסו למסוף במקום להישלח במייל.

## עדכון אתר קיים
אחרי משיכת קוד חדש יש להריץ `npm run db:migrate` מול מסד הנתונים.

## בדיקות
`npm test`, עם `TEST_DATABASE_URL` שמצביע על מסד **זמני** (הבדיקות מוחקות את הסכמה `public`).

## התקנה ב-Supabase וב-Vercel
1. ליצור פרויקט Supabase, ולהריץ `npm run db:migrate` עם ה-`DATABASE_URL` שלו.
2. Authentication: לבטל הרשמה עצמית; להגדיר שירות SMTP לשליחת מייל; ב-URL Configuration להוסיף את `<כתובת האתר>/set-password`.
3. Realtime → Settings: לבטל "Allow public access", כדי שרק ערוצים פרטיים יעבדו.
4. ב-Vercel לחבר את הריפו ולהגדיר: `DATABASE_URL` (כתובת ה-Transaction pooler), ‏`SUPABASE_URL`, ‏`SUPABASE_ANON_KEY`, ‏`SUPABASE_SERVICE_ROLE_KEY`, ‏`APP_URL`, ומומלץ גם `DATABASE_CA_CERT`.
5. ליצור את מנהלת המערכת עם `npm run create-admin`.
6. לבדוק: `/status` מציג שרת ומסד זמינים; מייל הצטרפות מגיע; הודעות צ'אט ומחיקתן מופיעות בזמן אמת בשני דפדפנים.
