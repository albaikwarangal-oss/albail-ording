# Al-Baik table ordering: setup

## 1. Database (Supabase)
1. Create a project at supabase.com.
2. SQL Editor: paste all of database.sql and Run.
3. Authentication, Sign In settings: turn off new user sign-ups.
4. Authentication, Users: Add user (your admin email and a strong password, auto-confirm). Copy the user ID.
5. SQL Editor: insert into admins values ('PASTE-USER-ID');
6. Project Settings, API: copy the Project URL and the anon (publishable) key. Never use the service_role or secret key.

## 2. Vercel
1. Unzip, and upload the folder contents to a new private GitHub repository.
2. vercel.com: Add New, Project, import the repository (framework: Next.js).
3. Add environment variables NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
4. Deploy. Admin is at /admin, QR codes at /qr.

## 3. Printer
Install the printer driver on the admin computer and make it the default. Send to kitchen opens the print window.
