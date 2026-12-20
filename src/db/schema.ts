import { pgTable, text, jsonb, bigint } from "drizzle-orm/pg-core";
export const schools = pgTable("schools", {
  id: text().primaryKey(),
  name: text().unique().notNull(),
  data: jsonb().$type<any>().notNull(),
});
export const sessions = pgTable("sessions", {
  id: text().primaryKey(),
  school: text().references(() => schools.id, { onDelete: "cascade" }),
  uid: text().notNull(),
  expires: bigint({ mode: "number" }).notNull(),
});
