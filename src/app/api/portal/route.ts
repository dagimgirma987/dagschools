import { db } from "@/db";
import { schools, sessions } from "@/db/schema";
import { eq, lt, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import {
  randomUUID as id,
  randomInt,
  randomBytes,
  scryptSync,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import mail from "nodemailer";
class Problem extends Error {}
function check(ok: any, msg = "Not permitted for this account.") {
  if (!ok) throw new Problem(msg);
}
function text(v: any, n = 120) {
  check(
    typeof v === "string" && v.trim() && v.length <= n,
    "Check all required fields.",
  );
  return v.trim();
}
function email(v: any) {
  let e = text(v, 254).toLowerCase();
  check(/^[^\s@,;<>]+@[^\s@,;<>]+\.\w+$/.test(e), "Enter a valid email.");
  return e;
}
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const hash = (p: string, s = randomBytes(16).toString("hex")) =>
  s + ":" + scryptSync(p, s, 64).toString("hex");
function valid(p: string, h: string) {
  return (
    !!h &&
    timingSafeEqual(Buffer.from(hash(p, h.split(":")[0])), Buffer.from(h))
  );
}
const tries = new Map<string, number[]>();
const day = () => new Date().toISOString().slice(0, 10);
const person = (role: string, name: string, address: string) => ({
  id: id(),
  role,
  name,
  email: email(address),
  start: day(),
  position: role,
  history: [],
});
const hook = process.env.MAIL_WEBHOOK_URL;
const manual = !(
  hook ||
  ((process.env.SMTP_URL || process.env.RESEND_API_KEY) &&
    process.env.MAIL_FROM)
);
async function deliver(to: string, pin: string) {
  const message = {
    from: process.env.MAIL_FROM,
    to,
    subject: "DagSchools verification",
    text: `Your DagSchools verification code is ${pin}. Expires in 15 minutes. If you did not request this, ignore this email.`,
  };
  try {
    if (hook) {
      // Google Apps Script web app that sends the email from your Gmail
      const response = await fetch(hook, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          secret: process.env.MAIL_WEBHOOK_SECRET || "",
          to,
          subject: message.subject,
          text: message.text,
          name: "DagSchools",
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok || (await response.text()).trim() !== "ok")
        throw new Error();
    } else if (process.env.RESEND_API_KEY) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error();
    } else await mail.createTransport(process.env.SMTP_URL!).sendMail(message);
  } catch {
    throw new Problem("Email delivery failed. Contact your administrator.");
  }
}
const code = (u: any) => (manual && u.until > Date.now() ? u.code : undefined);
export async function POST(req: NextRequest) {
  try {
    check(
      req.headers.get("content-type")?.startsWith("application/json") &&
        req.headers.get("sec-fetch-site") !== "cross-site",
    );
    const b = await req.json(),
      a = b.action,
      now = Date.now(),
      token = digest(req.cookies.get("dag")?.value || "");
    let cookie = "",
      age = 0;
    const result = await db.transaction(async (tx) => {
      if (a === "logout") {
        await tx.delete(sessions).where(eq(sessions.id, token));
        return { signedOut: true };
      }
      if (["login", "activate", "reset"].includes(a)) {
        const key =
          (req.headers.get("x-forwarded-for") || "local") +
          (b.role === "Admin" ? "admin" : String(b.email).trim().toLowerCase());
        const list = (tries.get(key) || []).filter((t) => now - t < 300000);
        check(
          list.length < 16,
          "Too many attempts. Try again in five minutes.",
        );
        tries.set(key, [...list, now]);
        const pass = text(b.password, 200);
        let school = null,
          uid = "admin";
        const fail = "Check your role, email and password.";
        if (b.role === "Admin") {
          check(
            a === "login" && valid(
              pass,
              process.env.ADMIN_HASH ||
                (process.env.ADMIN_PASSWORD
                  ? hash(process.env.ADMIN_PASSWORD)
                  : ""),
            ),
            "Incorrect admin password.",
          );
        } else {
          const address = email(b.email);
          const rows = await tx
            .select()
            .from(schools)
            .where(
              sql`exists (select 1 from jsonb_array_elements(${schools.data}->'users') u where u->>'email'=${address} and u->>'role'=${String(b.role)})`,
            )
            .for("update");
          if (a === "login" && rows.length > 1 && !b.school)
            return { specific: true };
          const row = rows.find((r) => !b.school || r.name === b.school.trim());
          check(
            row,
            a === "login"
              ? fail
              : "No matching invitation. Check your school, role and email.",
          );
          const u = row!.data.users.find(
            (x: any) => x.email === address && x.role === b.role,
          );
          school = row!.id;
          uid = u.id;
          if (a === "login")
            check(
              valid(pass, u.hash),
              u.hash ? fail : "Activate your account first.",
            );
          else {
            check(
              a === "reset" ? u.hash : !u.hash,
              a === "reset"
                ? "Activate your account first."
                : "Already activated. Please sign in.",
            );
            check(pass.length >= 8, "Use at least 8 characters.");
            check(
              b.school?.trim() === row!.name,
              "Enter the registered school name.",
            );
            if (!b.code) {
              check(
                !u.sent || now - u.sent > 60000,
                "Wait a minute before requesting another code.",
              );
              u.code = String(randomInt(100000, 1000000));
              u.until = now + 900000;
              u.sent = now;
              if (!manual) await deliver(u.email, u.code);
              await tx
                .update(schools)
                .set({ data: row!.data })
                .where(eq(schools.id, school));
              return {
                verify: manual
                  ? `Ask your ${u.role === "Director" ? "admin" : "director"} for the code shown beside your registration. It expires in 15 minutes.`
                  : "Check your email for a six-digit code. It expires in 15 minutes.",
              };
            }
            check(
              u.until > now && b.code === u.code,
              "Incorrect or expired verification code.",
            );
            delete u.code;
            delete u.until;
            u.hash = hash(pass);
            await tx.delete(sessions).where(eq(sessions.uid, uid));
            await tx
              .update(schools)
              .set({ data: row!.data })
              .where(eq(schools.id, school));
          }
        }
        tries.delete(key);
        cookie = randomBytes(32).toString("hex");
        age = b.remember ? 2592000 : 43200;
        await tx.delete(sessions).where(lt(sessions.expires, now));
        await tx.insert(sessions).values({
          id: digest(cookie),
          uid,
          school,
          expires: now + age * 1000,
        });
        return { ok: true };
      }
      const [s] = await tx
        .select()
        .from(sessions)
        .where(eq(sessions.id, token));
      if (!s || s.expires < now) return { signedOut: true };
      if (s.uid === "admin") {
        if (a === "addSchool") {
          const name = text(b.name),
            director = person("Director", "Director", b.email);
          await tx.execute(sql`select pg_advisory_xact_lock(2001)`);
          const existing = await tx.select().from(schools);
          check(
            !existing.some(
              (r) =>
                r.name.toLowerCase() === name.toLowerCase() ||
                r.data.users[0].email === director.email,
            ),
            "School or director already registered.",
          );
          await tx.insert(schools).values({
            id: id(),
            name,
            data: {
              users: [director],
              students: [],
              classes: [],
              marks: {},
              sheets: {},
              messages: [],
              rules: [],
              former: [],
              pay: [],
            },
          });
        } else if (a === "removeSchool")
          await tx.delete(schools).where(eq(schools.id, text(b.id)));
        else check(a === "get");
        return {
          me: { role: "Admin", name: "Administrator" },
          schools: (await tx.select().from(schools)).map(
            ({ id, name, data }) => ({
              id,
              name,
              email: data.users[0].email,
              active: !!data.users[0].hash,
              code: code(data.users[0]),
            }),
          ),
        };
      }
      const [row] = await tx
        .select()
        .from(schools)
        .where(eq(schools.id, s.school!))
        .for("update");
      if (!row) return { signedOut: true };
      const d = row.data,
        users: any[] = d.users,
        classes: any[] = d.classes,
        students: any[] = d.students;
      const user = (i: string) => users.find((x) => x.id === i),
        teacher = (i: string) => user(i)?.role === "Teacher",
        me = user(s.uid);
      if (!me) return { signedOut: true };
      const director = me.role === "Director",
        parent = me.role === "Parent";
      const c = classes.find((x) => x.id === b.classId),
        t = user(b.id),
        month = () => {
          check(/^\d{4}-(0[1-9]|1[012])$/.test(b.month), "Select a month.");
          return b.month;
        };
      if (a !== "get") {
        if (a === "message") {
          check(user(b.to) && b.to !== me.id);
          d.messages.push({
            id: id(),
            from: me.id,
            to: b.to,
            body: text(b.body, 3000),
            time: now,
          });
        } else if (a === "marks" || a === "attendance") {
          const staff = b.classId === "staff";
          const roster = staff
            ? users.filter((x) => teacher(x.id))
            : students.filter((x) => x.classId === c?.id);
          check(roster.length, "No entries yet.");
          const values: any = {};
          if (a === "marks") {
            check(
              c?.subjects.some(
                (x: any) => x.id === b.subject && x.teacher === me.id,
              ) && [1, 2].includes(b.term),
            );
            for (const x of roster) {
              const line = b.values[x.id];
              check(
                Array.isArray(line) &&
                  line.length === 6 &&
                  line.every(
                    (n: any, i: number) =>
                      n === "" ||
                      (typeof n === "number" &&
                        n >= 0 &&
                        n <= [10, 10, 10, 10, 10, 50][i]),
                  ),
                "Check the maximum score in each column.",
              );
              values[x.id] = line;
            }
            d.marks[b.subject + ":" + b.term] = values;
          } else {
            check(staff ? director : c && c.head === me.id);
            const key = b.classId + ":" + month();
            check(!d.sheets[key]?.archive, "This month is archived.");
            for (const x of roster) {
              const line = b.values[x.id];
              check(
                Array.isArray(line) &&
                  line.length ===
                    new Date(
                      +b.month.slice(0, 4),
                      +b.month.slice(5),
                      0,
                    ).getDate() &&
                  line.every((n: any) => ["", "P", "A", "L", "E"].includes(n)),
                "Check attendance entries.",
              );
              values[x.id] = line;
            }
            d.sheets[key] = {
              values,
              archive: !!b.archive,
              names: Object.fromEntries(roster.map((x) => [x.id, x.name])),
            };
          }
        } else {
          check(director);
          switch (a) {
            case "invite": {
              check(["Teacher", "Parent"].includes(b.role));
              const p = person(b.role, text(b.name), b.email);
              check(
                !users.some((x) => x.email === p.email && x.role === p.role),
                "Already registered.",
              );
              users.push(p);
              break;
            }
            case "class": {
              const name = text(b.name);
              check(
                !classes.some((x) => x.name === name && x !== c),
                "Class already exists.",
              );
              check(!b.head || teacher(b.head));
              const item = c || { id: id(), subjects: [] };
              Object.assign(item, { name, head: b.head || "" });
              if (!c) classes.push(item);
              break;
            }
            case "subject": {
              check(c && teacher(b.teacher));
              const name = text(b.name),
                sub = c.subjects.find((x: any) => x.id === b.id);
              check(
                !c.subjects.some(
                  (x: any) =>
                    x.name.toLowerCase() === name.toLowerCase() && x !== sub,
                ),
                "Subject already exists.",
              );
              if (sub) Object.assign(sub, { name, teacher: b.teacher });
              else c.subjects.push({ name, teacher: b.teacher, id: id() });
              break;
            }
            case "student": {
              check(c && user(b.parent)?.role === "Parent");
              const number = text(b.number);
              check(
                !students.some((x) => x.number === number),
                "Student ID already exists.",
              );
              students.push({
                id: id(),
                number,
                name: text(b.name),
                classId: c.id,
                parent: b.parent,
              });
              break;
            }
            case "removeStudent":
              d.students = students.filter((x) => x.id !== b.id);
              for (const m of Object.values<any>(d.marks)) delete m[b.id];
              for (const sheet of Object.values<any>(d.sheets)) {
                delete sheet.values[b.id];
                delete sheet.names[b.id];
              }
              break;
            case "position":
            case "removeTeacher": {
              check(teacher(b.id));
              t.history.push({
                position: t.position,
                start: t.since || t.start,
                end: day(),
                courses: classes.flatMap((x) => [
                  ...(x.head === t.id ? [x.name + " head"] : []),
                  ...x.subjects
                    .filter((y: any) => y.teacher === t.id)
                    .map((y: any) => x.name + " " + y.name),
                ]),
              });
              if (a === "position") {
                t.position = text(b.position);
                t.since = day();
                break;
              }
              d.former.push({
                id: t.id,
                name: t.name,
                start: t.start,
                end: day(),
                history: t.history,
              });
              d.users = users.filter((x) => x !== t);
              for (const x of classes) {
                if (x.head === t.id) x.head = "";
                for (const y of x.subjects)
                  if (y.teacher === t.id) y.teacher = "";
              }
              await tx.delete(sessions).where(eq(sessions.uid, t.id));
              break;
            }
            case "pay": {
              check(
                teacher(b.id) &&
                  [b.salary, b.bonus, b.deduction].every(
                    (x) => Number.isFinite(x) && x >= 0,
                  ) &&
                  b.salary + b.bonus >= b.deduction,
                "Invalid salary details.",
              );
              const key = t.id + month();
              d.pay = d.pay.filter((x: any) => x.key !== key);
              d.pay.push({
                key,
                uid: t.id,
                name: t.name,
                month: b.month,
                salary: b.salary,
                bonus: b.bonus,
                deduction: b.deduction,
                paid: !!b.paid,
              });
              break;
            }
            case "rule": {
              const file = b.file ? text(b.file, 3000000) : "";
              check(
                !file || /^data:application\/pdf;base64,JVBER/.test(file),
                "Upload a PDF under 2 MB.",
              );
              d.rules.unshift({
                id: id(),
                title: text(b.title),
                body: b.body ? text(b.body, 5000) : "",
                file,
              });
              break;
            }
            case "removeRule":
              d.rules = d.rules.filter((x: any) => x.id !== b.id);
              break;
            default:
              check(false);
          }
        }
        await tx.update(schools).set({ data: d }).where(eq(schools.id, row.id));
      }
      const kids = d.students.filter(
        (x: any) =>
          director ||
          x.parent === me.id ||
          classes.some(
            (g) =>
              g.id === x.classId &&
              (g.head === me.id ||
                g.subjects.some((y: any) => y.teacher === me.id)),
          ),
      );
      const groups = classes.filter(
        (g) =>
          director ||
          g.head === me.id ||
          g.subjects.some((y: any) => y.teacher === me.id) ||
          kids.some((x: any) => x.classId === g.id),
      );
      const filter = (v: any) =>
        Object.fromEntries(
          Object.entries(v).filter(([i]) => kids.some((x: any) => x.id === i)),
        );
      const marks: any = {},
        sheets: any = {};
      for (const g of groups)
        for (const y of g.subjects)
          if (director || parent || y.teacher === me.id)
            for (const term of [1, 2]) {
              const k = y.id + ":" + term;
              if (d.marks[k]) marks[k] = filter(d.marks[k]);
            }
      for (const [k, v] of Object.entries<any>(d.sheets)) {
        const group = groups.find((g) => g.id === k.split(":")[0]);
        if (director) sheets[k] = v;
        else if (group && (parent || group.head === me.id))
          sheets[k] = {
            archive: v.archive,
            values: filter(v.values),
            names: filter(v.names),
          };
      }
      const publicUser = ({
        id,
        name,
        role,
        position,
        start,
        email,
        hash,
        ...rest
      }: any) => ({
        id,
        name,
        role,
        position,
        start,
        ...(director
          ? { email, active: !!hash, code: code(rest), history: rest.history }
          : {}),
      });
      return {
        school: row.name,
        me: publicUser(me),
        users: d.users
          .filter((u: any) => !parent || u.role !== "Parent" || u === me)
          .map(publicUser),
        classes: groups,
        students: kids,
        marks,
        sheets,
        rules: d.rules,
        pay: d.pay.filter((x: any) => director || x.uid === me.id),
        former: director ? d.former : [],
        messages: d.messages.filter(
          (x: any) => x.from === me.id || x.to === me.id,
        ),
      };
    });
    const https =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:";
    const r = NextResponse.json(result);
    if (cookie || a === "logout")
      r.cookies.set("dag", cookie, {
        httpOnly: true,
        sameSite: https ? "none" : "lax",
        partitioned: https,
        secure: https,
        path: "/",
        maxAge: age,
      });
    return r;
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Problem
            ? e.message
            : "Could not save. Check your details and try again.",
      },
      { status: 400 },
    );
  }
}
