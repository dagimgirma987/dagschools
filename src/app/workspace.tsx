import { useState } from "react";
import {
  Building2,
  BookOpen,
  UsersRound,
  GraduationCap,
  ClipboardList,
  CalendarDays,
  ChartColumn,
  MessagesSquare,
  ScrollText,
  Wallet,
  UserRound,
  Trash2,
  RefreshCw,
  Library,
} from "lucide-react";
import Academics from "./academics";
const icons = {
  Schools: Building2,
  Classes: Library,
  Teachers: GraduationCap,
  Parents: UsersRound,
  Students: UserRound,
  "Mark lists": ClipboardList,
  Attendance: CalendarDays,
  "Staff attendance": CalendarDays,
  Reports: ChartColumn,
  Payroll: Wallet,
  Messages: MessagesSquare,
  "School rules": ScrollText,
  "My children": BookOpen,
};
function Field({
  name,
  label,
  type = "text",
  opts,
  value,
  optional = false,
}: any) {
  return (
    <label>
      {label}
      {opts ? (
        <select name={name} required={!optional} defaultValue={value || ""}>
          <option value="">{optional ? "Unassigned" : "Select…"}</option>
          {opts.map((x: any) => (
            <option key={x.id} value={x.id}>
              {x.name}
              {x.email ? " · " + x.email : ""}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={type}
          min={type === "number" ? 0 : undefined}
          step={type === "number" ? ".01" : undefined}
          name={name}
          defaultValue={value}
          placeholder={label}
          required={!optional}
        />
      )}
    </label>
  );
}
export default function Workspace({ d, call, busy }: any) {
  const role = d.me.role,
    admin = role === "Admin",
    dir = role === "Director",
    teacher = role === "Teacher";
  const tabs = Object.keys(icons).filter((t) =>
    admin
      ? t === "Schools"
      : dir
        ? !["Schools", "My children"].includes(t)
        : teacher
          ? [
              "Mark lists",
              "Messages",
              "Payroll",
              "School rules",
              ...(d.classes.some((g: any) => g.head === d.me.id)
                ? ["Attendance"]
                : []),
            ].includes(t)
          : [
              "My children",
              "Mark lists",
              "Attendance",
              "Reports",
              "Messages",
              "School rules",
            ].includes(t),
  );
  if (!dir && !teacher && !admin) tabs.unshift(tabs.pop()!);
  const [view, V] = useState(tabs[0]),
    [recipient, R] = useState(""),
    [resume, Z] = useState("");
  const tab = tabs.includes(view) ? view : tabs[0];
  const users: any[] = d.users || [],
    teachers = users.filter((x) => x.role === "Teacher"),
    parents = users.filter((x) => x.role === "Parent");
  const name = (i: string) =>
    users.find((x) => x.id === i)?.name || "Unassigned";
  const contacts = users.filter((x) => x.id !== d.me.id);
  const person = contacts.find((x) => x.id === recipient) || contacts[0];
  function remove(action: string, x: any) {
    return (
      <button
        className="danger"
        title="Delete"
        disabled={busy}
        onClick={() => {
          if (
            confirm(
              `Delete ${x.name || x.title}? ${action === "removeSchool" ? "All school records will be lost." : action === "removeTeacher" ? "Access will end and work history will be retained." : "This cannot be undone."}`,
            )
          )
            call({ action, id: x.id });
        }}
      >
        <Trash2 size={16} /> Delete
      </button>
    );
  }
  function form(
    action: string,
    title: string,
    fields: React.ReactNode,
    init: any = {},
  ) {
    return (
      <form
        className="tools"
        onSubmit={async (e) => {
          e.preventDefault();
          const el = e.currentTarget,
            b: any = {
              ...init,
              action,
              ...Object.fromEntries(new FormData(el)),
            };
          if (action === "pay")
            for (const k of ["salary", "bonus", "deduction"]) b[k] = +b[k];
          if (b.file?.size) {
            if (b.file.size > 2000000) {
              alert("Choose a PDF under 2 MB.");
              return;
            }
            const f = b.file;
            b.file = await new Promise((resolve) => {
              const r = new FileReader();
              r.onload = () => resolve(r.result);
              r.readAsDataURL(f);
            });
          } else delete b.file;
          if (await call(b)) el.reset();
        }}
      >
        {fields}
        <button className="primary" disabled={busy}>
          {title}
        </button>
      </form>
    );
  }
  function registration(x: any) {
    return (
      <small>
        {x.email} · {x.active ? "Active" : "Awaiting activation"}{" "}
        {x.code && <strong> · Verification code: {x.code}</strong>}
      </small>
    );
  }
  const staff = tab === "Teachers",
    list = staff ? teachers : parents;
  const staffField = <Field label="Teacher" name="teacher" opts={teachers} />;
  return (
    <main className="workspace">
      <aside>
        <h3>{d.school || "DagSchools"}</h3>
        <small>
          {d.me.name} · {role}
        </small>
        <div className="tabs">
          {tabs.map((t) => {
            const Icon = icons[t as keyof typeof icons];
            return (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => V(t)}
              >
                <Icon />
                {t}
              </button>
            );
          })}
        </div>
      </aside>
      <section className="card panel" key={tab}>
        <div className="row">
          <h2>{tab}</h2>
          <button
            aria-label="Refresh"
            className="bare"
            disabled={busy}
            onClick={() => call({ action: "get" })}
          >
            <RefreshCw size={18} />
          </button>
        </div>
        {admin && (
          <>
            <p>
              Register a school with one director. The director activates their
              account using these exact details.
            </p>
            {form(
              "addSchool",
              "Register school",
              <>
                <Field label="School name" name="name" />
                <Field label="Director email" name="email" type="email" />
              </>,
            )}
            <h3>Registered schools · {d.schools.length}</h3>
            {d.schools.map((x: any) => (
              <article key={x.id} className="row">
                <div>
                  {x.name}
                  {registration(x)}
                </div>
                {remove("removeSchool", x)}
              </article>
            ))}
          </>
        )}
        {(staff || tab === "Parents") && (
          <>
            <p>
              Register an email before the {staff ? "teacher" : "parent"}{" "}
              activates their account.
            </p>
            {form(
              "invite",
              staff ? "Add teacher" : "Add parent",
              <>
                <Field label="Full name" name="name" />
                <Field label="Email address" name="email" type="email" />
              </>,
              { role: staff ? "Teacher" : "Parent" },
            )}
            <h3>
              {tab} · {list.length}
            </h3>
            {list.map((x) => (
              <article key={x.id}>
                <div className="row">
                  <div>
                    {x.name} · {x.position}
                    {registration(x)}
                  </div>
                  {staff && remove("removeTeacher", x)}
                </div>
                {staff && (
                  <details>
                    <summary>Update position</summary>
                    {form(
                      "position",
                      "Update position",
                      <Field label="New position" name="position" />,
                      { id: x.id },
                    )}
                  </details>
                )}
              </article>
            ))}
            {staff && (
              <>
                <h3>Employment archive</h3>
                {d.former.length === 0 && <p>No former staff.</p>}
                {d.former.map((x: any) => (
                  <article key={x.id}>
                    <div className="row">
                      {x.name}
                      <button onClick={() => Z(resume === x.id ? "" : x.id)}>
                        Work experience
                      </button>
                    </div>
                    {resume === x.id && (
                      <div className="print">
                        <h2>{x.name}</h2>
                        <h3>Work experience · {d.school}</h3>
                        <p>
                          Employed from {x.start} to {x.end}
                        </p>
                        {x.history.map((h: any, i: number) => (
                          <p key={i}>
                            {h.position} · {h.start} – {h.end}
                            <br />
                            {h.courses.join(", ")}
                          </p>
                        ))}
                        <button onClick={() => window.print()}>
                          Print / Save PDF
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </>
            )}
          </>
        )}
        {tab === "Classes" && (
          <>
            <p>
              Start by registering teachers and parents. Assign a class head to
              take attendance, then add subjects to each class.
            </p>
            {form(
              "class",
              "Add class",
              <>
                <Field name="name" label="Class name" />
                <Field
                  name="head"
                  label="Class head"
                  opts={teachers}
                  optional
                />
              </>,
            )}
            <h3>Classes · {d.classes.length}</h3>
            {d.classes.map((g: any) => (
              <article key={g.id}>
                <h3>{g.name}</h3>
                <small>Attendance · {name(g.head)}</small>
                <details>
                  <summary>Edit class & head</summary>
                  {form(
                    "class",
                    "Update class",
                    <>
                      <Field name="name" label="Class name" value={g.name} />
                      <Field
                        name="head"
                        label="Class head"
                        opts={teachers}
                        value={g.head}
                        optional
                      />
                    </>,
                    { classId: g.id },
                  )}
                </details>
                {g.subjects.map((s: any) => (
                  <details key={s.id}>
                    <summary>
                      {s.name} · {name(s.teacher)}
                    </summary>
                    {form(
                      "subject",
                      "Save assignment",
                      <>
                        <Field name="name" label="Subject" value={s.name} />
                        <Field
                          label="Teacher"
                          name="teacher"
                          opts={teachers}
                          value={s.teacher}
                        />
                      </>,
                      { id: s.id, classId: g.id },
                    )}
                  </details>
                ))}
                {teachers.length ? (
                  form(
                    "subject",
                    "Add subject",
                    <>
                      <Field name="name" label="Subject name" />
                      {staffField}
                    </>,
                    { classId: g.id },
                  )
                ) : (
                  <p>Add a teacher to assign subjects.</p>
                )}
              </article>
            ))}
          </>
        )}
        {["Students", "My children"].includes(tab) && (
          <>
            {dir &&
              (parents.length && d.classes.length ? (
                form(
                  "student",
                  "Add student",
                  <>
                    <Field label="Student name" name="name" />
                    <Field label="ID no." name="number" />
                    <Field name="classId" label="Class" opts={d.classes} />
                    <Field name="parent" label="Parent" opts={parents} />
                  </>,
                )
              ) : (
                <p>
                  Register a parent and create a class before adding students.
                </p>
              ))}
            {!d.students.length && <p>No students linked yet.</p>}
            {d.students.map((x: any) => (
              <article className="row" key={x.id}>
                <div>
                  {x.name}
                  <small>
                    ID {x.number} ·{" "}
                    {d.classes.find((g: any) => g.id === x.classId)?.name} ·
                    Parent: {name(x.parent)}
                  </small>
                </div>
                {dir ? (
                  remove("removeStudent", x)
                ) : (
                  <button onClick={() => V("Reports")}>Reports</button>
                )}
              </article>
            ))}
          </>
        )}
        {["Mark lists", "Reports", "Attendance", "Staff attendance"].includes(
          tab,
        ) && <Academics {...{ d, call, tab, busy }} />}
        {tab === "Payroll" && (
          <>
            {dir && (
              <>
                <p>
                  Record monthly pay in ETB. Saving the same teacher and month
                  replaces that entry.
                </p>
                {form(
                  "pay",
                  "Save payroll",
                  <>
                    <Field label="Teacher" name="id" opts={teachers} />
                    <Field
                      label="Month"
                      name="month"
                      type="month"
                      value={new Date().toISOString().slice(0, 7)}
                    />
                    {["salary", "bonus", "deduction"].map((k) => (
                      <Field
                        key={k}
                        label={k[0].toUpperCase() + k.slice(1)}
                        name={k}
                        type="number"
                        value={0}
                      />
                    ))}
                    <label className="tick">
                      <input name="paid" type="checkbox" /> Paid
                    </label>
                  </>,
                )}
              </>
            )}
            {!d.pay.length && <p>No payroll records yet.</p>}
            {d.pay
              .slice()
              .reverse()
              .map((x: any) => (
                <article key={x.key}>
                  {x.name} · {x.month}
                  <small>
                    Salary {x.salary} + bonus {x.bonus} − deduction{" "}
                    {x.deduction}
                  </small>
                  <strong>
                    Net {(x.salary + x.bonus - x.deduction).toFixed(2)} ETB ·{" "}
                    {x.paid ? "Paid" : "Pending"}
                  </strong>
                </article>
              ))}
          </>
        )}
        {tab === "Messages" &&
          (person ? (
            <>
              <label>
                Conversation
                <select value={person.id} onChange={(e) => R(e.target.value)}>
                  {contacts.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · {x.role} (
                      {
                        d.messages.filter(
                          (m: any) => m.to === x.id || m.from === x.id,
                        ).length
                      }
                      )
                    </option>
                  ))}
                </select>
              </label>
              {form(
                "message",
                "Send message",
                <label>
                  Message
                  <textarea
                    required
                    maxLength={3000}
                    name="body"
                    placeholder={"Write to " + person.name}
                  />
                </label>,
                { to: person.id },
              )}
              {d.messages
                .slice()
                .reverse()
                .filter((m: any) => m.to === person.id || m.from === person.id)
                .map((m: any) => (
                  <article key={m.id}>
                    <small>
                      {m.from === d.me.id ? "You" : person.name} ·{" "}
                      {new Date(m.time).toLocaleString()}
                    </small>
                    <p>{m.body}</p>
                  </article>
                ))}
            </>
          ) : (
            <p>No contacts yet.</p>
          ))}
        {tab === "School rules" && (
          <>
            {dir &&
              form(
                "rule",
                "Publish rule",
                <>
                  <Field name="title" label="Title" />
                  <label>
                    Description
                    <textarea name="body" />
                  </label>
                  <label>
                    PDF · up to 2 MB
                    <input type="file" name="file" accept="application/pdf" />
                  </label>
                </>,
              )}
            {!d.rules.length && <p>No rules published yet.</p>}
            {d.rules.map((x: any) => (
              <article key={x.id}>
                <div className="row">
                  <h3>{x.title}</h3>
                  {dir && remove("removeRule", x)}
                </div>
                <p>{x.body}</p>
                {x.file && (
                  <a download={x.title + ".pdf"} href={x.file}>
                    Download PDF
                  </a>
                )}
              </article>
            ))}
          </>
        )}
      </section>
    </main>
  );
}
