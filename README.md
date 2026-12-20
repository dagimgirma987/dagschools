# DagSchools

## Presentation checklist

Use fictional information only. Use different devices or separate browser profiles for each account. Tabs in one browser profile share a session.

1. Admin → sign in with the configured password → register a unique school name and director email. Keep this page open.
2. In another profile select Director → Activate account. Enter the exact school name, registered email, and a new password. Request a code. If email is not configured, refresh the Admin school list and privately give the director the code shown there. Check identity before sharing a code, including on password resets. It expires in 15 minutes. Do not project the admin screen.
3. Director → Teachers and Parents → register each by email. Their activation codes appear on the corresponding director lists in manual mode. Select Classes → create a class, select the attendance head and add courses with assigned teachers. Students → link each student to a class and parent. Reuse a parent for siblings.
4. Teacher → choose class, subject and semester. Enter marks and save. Only a class head can take student attendance. Save drafts before switching screens; archive only after checking the month. Archiving locks the month. Staff attendance is director-only.
5. Parent → check results, reports and attendance. Changes refresh within about 20 seconds or use Refresh. Director → Reports → Annual → Export class CSV for Excel or print a PDF for one student. Marks represent one academic year; use distinct class names including the year for later cohorts. Export a backup before deleting anything.
6. Install app from the HTTPS site directly, not inside a preview frame. Android and desktop: Chrome/Edge menu → Install. iOS: Safari → Share → Add to Home Screen. Sessions persist for 30 days with Remember me (otherwise 12 hours). Connection loss does not log you out. No offline writes or local cache of school records. Reconnect and save before closing a draft. Browser data clearing, private mode, session expiry and explicit sign-out can require a new login.

## Free presentation deployment

- Use Node 22 and PostgreSQL. Create a free Neon PostgreSQL database. Set `DATABASE_URL` to its SSL connection string. Never commit `.env` files.
- Create a fresh admin password, not one shared in a chat. In Bash run `read -rs PASS; printf '%s' "$PASS" | node admin-hash.mjs; unset PASS` then type it and press Enter. Store the resulting salted hash as `ADMIN_HASH` on the server only.
- Run `npm ci` and `npx drizzle-kit push` once against the empty target database with DATABASE_URL configured. Review target details before applying database changes. No seed data is required.
- Push to a private repository. Create a Render Free Web Service with the same DATABASE_URL and ADMIN_HASH; build `npm ci --include=dev && npm run build`, start `npm run start`, health check `/api/health`. Open the HTTPS site a few minutes before presenting because free services sleep. Do not use Render’s expiring free database for persistent data.
- Email: set `RESEND_API_KEY` and `MAIL_FROM` (an address on your verified domain). On hosts allowing SMTP you may instead set `SMTP_URL` and `MAIL_FROM`. Without a complete pair, verification is by private code handoff, not proof of email ownership. Test delivery and resets before inviting anyone.
- The app is a pilot, not an audited student information system. Before live use, review permissions and local student privacy obligations, set up monitored backups, durable rate limiting, email delivery and MFA for privileged users. School data is stored as a transactionally updated JSON document per school. For larger deployments separate documents and records into dedicated storage and database tables, and add conflict handling for simultaneous spreadsheet edits. Avoid simultaneous edits of the same sheet. School deletion is permanent.

## UI components

`Campus` in `src/app/page.tsx` mounts the WebP illustration and pointer/scroll effects in `Login`. The `.scene` and `.roles` rules in `src/app/globals.css` control perspective and motion fallbacks. `workspace.tsx` handles the role navigation; `academics.tsx` contains the grids and reports. Role checks run in `api/portal/route.ts`.
