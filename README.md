# Healing voices 2.0 - 2026

Responsive event registration site with sequential attendee numbers, private attendee administration, and personalized invitation PDFs.

## Deploy on Vercel

This site uses Vercel Node.js Functions in `api/` and a Neon Postgres database. Vercel deploys files under the root `api/` directory as functions; static hosting alone (including XAMPP/Apache) will not run these endpoints.

1. Connect a Neon Postgres database to the Vercel project. The Neon integration provides `POSTGRES_URL`; the API uses it automatically. For another Postgres provider, set `DATABASE_URL` in Vercel instead.
2. Add `ADMIN_PASSWORD` as a long, unique secret in the same Vercel environments. Do not commit the value or put it in browser code.
3. Redeploy the project. The attendee table is created automatically on the first registration or admin-list request.
4. Open `/admin.html` and sign in with `ADMIN_PASSWORD` to view the list and export PDF, Excel, or Word files.

New registrations receive `01`, `02`, `03`, and so on from the Postgres identity sequence. Clearing the list from the admin page deletes all attendee records and restarts the sequence at `01`.

## Registration behavior

The database stores the name, email, international phone number, registration time, and consent flag. The API also sends a FormSubmit notification to `fadelemichael2@gmail.com` with a copy to `olaideolaitan57@gmail.com`. A saved registration remains successful if the notification service is temporarily unavailable.

Existing FormSubmit-only registrations are not automatically imported into the database. They can be added separately if you provide an attendee export.

## Local preview

Serve the folder with Vercel CLI (`vercel dev`) after setting either `DATABASE_URL` or `POSTGRES_URL`, plus `ADMIN_PASSWORD`, in a local, ignored `.env.local` file. Plain XAMPP static hosting cannot execute the `/api` functions.
