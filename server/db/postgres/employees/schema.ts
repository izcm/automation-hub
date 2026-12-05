import { pgTable, text } from "drizzle-orm/pg-core";

import { timestampColumns } from "@a2zb/postgres";

export const employeesTable = pgTable("employees", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  ...timestampColumns,
});
