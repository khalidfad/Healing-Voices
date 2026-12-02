# Run attendee registration and admin on XAMPP

1. Open XAMPP and start **Apache** and **MySQL**.
2. Open `local-api/config.php` and change `admin_password` from `change-this-local-password` to your own password. The local config file is excluded from Git.
3. Open the homepage at `http://localhost/web/hv/`. The first local API request creates the `healing_voices` database and table automatically (or import `database.sql` in phpMyAdmin if your MySQL user cannot create databases). New signups are saved in MySQL and receive participant numbers `01`, `02`, `03`, and so on.
4. Open the attendee manager at `http://localhost/web/hv/admin.html`. Sign in with the password from `local-api/config.php`.

The admin page can export PDF, Excel (`.xlsx`), and Word (`.docx`) files. **Clear list** permanently deletes local registrations and restarts numbering at `01`.

The localhost adapter uses PHP and MySQL. For Vercel deployment, use the Node API in `api/` and configure `DATABASE_URL` and `ADMIN_PASSWORD` in the Vercel project instead; Vercel does not execute these XAMPP PHP endpoints.

The local registration endpoint also attempts the existing FormSubmit notification. A saved RSVP remains in MySQL if that notification fails.
