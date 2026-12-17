import type { Topic } from "../types";

export const schemaEnforcementEvolution: Topic = {
  id: "schema-enforcement-evolution",
  glossary: ["Schema enforcement", "Schema evolution", "mergeSchema", "overwriteSchema"],
  title: "Schema enforcement vs. schema evolution",
  shortDescription: "Delta's default schema checks and ways to evolve or replace a schema.",
  sections: [
    {
      heading: "Enforcement is the default",
      paragraphs: [
        "For a Delta DataFrame write, source columns must exist in the target table unless schema evolution is enabled. Target columns missing from the DataFrame are filled with null, subject to table constraints.",
        "Type compatibility depends on the operation and runtime. For example, Databricks attempts safe casts during inserts and merges. Schema enforcement can catch unexpected columns and incompatible types, but it does not replace checks for missing or incorrect values.",
      ],
    },
    {
      heading: "Two ways to change the schema",
      paragraphs: [
        "mergeSchema permits additive schema evolution: a write can introduce new columns that the target table doesn't yet have, and Delta adds them to the schema rather than rejecting the write.",
        "overwriteSchema replaces the table's schema outright with whatever the incoming write defines. This is meant for a deliberate full redefinition of a table, not routine evolution, since it can silently drop columns that aren't in the new write.",
      ],
      table: {
        caption: "Schema options for DataFrame writes",
        headers: ["Option", "Effect", "Typical use"],
        rows: [
          ["(default, neither set)", "Reject extra source columns; fill missing target columns with null", "Writes that should keep the existing schema"],
          ["mergeSchema = true", "Add new columns found in the write", "A new field was added upstream and should flow through"],
          ["overwriteSchema = true", "Replace the table's schema entirely", "A deliberate, full redefinition of the table's structure"],
        ],
      },
    },
    {
      heading: "Scope evolution to the write",
      paragraphs: [
        "Enable schema evolution explicitly for the write that needs it. Session-wide automatic schema evolution can apply to other writes in the same Spark session, making unintended schema changes harder to catch.",
      ],
      warning: "Session-wide automatic schema evolution can allow unintended changes across multiple writes.",
    },
  ],
  example: {
    title: "Adding a column differs from replacing a schema",
    description: "Existing nullable columns: order_id, amount, currency. Incoming data contains order_id, amount, coupon instead.",
    table: {
      headers: ["Write choice", "Resulting schema", "Effect"],
      rows: [
        ["Default append", "Unchanged", "Reject the new coupon column"],
        ["Append with mergeSchema", "order_id, amount, currency, coupon", "Keep currency; incoming rows have NULL currency"],
        ["Overwrite with overwriteSchema", "order_id, amount, coupon", "Replace data and schema; currency disappears"],
      ],
    },
    takeaway: "Allowing an additive column and replacing an entire table schema are different operations. Choose the write mode and evolution option together, then validate consumers.",
  },
  selfTest: [
    {
      question: "A write adds a new column that the target Delta table doesn't have. What happens by default, and what flag changes that?",
      answer: "By default the write is rejected, since the column doesn't match the existing schema. Setting mergeSchema to true allows the new column to be added additively.",
    },
    {
      question: "When is overwriteSchema appropriate, and why is it riskier than mergeSchema?",
      answer: "It's appropriate for a deliberate, full redefinition of a table's structure. It's riskier because it replaces the schema outright and can silently drop columns that exist in the table but not in the new write.",
    },
    {
      question: "Why enable schema evolution for an individual write instead of the whole Spark session?",
      answer: "Session-wide automatic schema evolution can affect other writes and allow unintended schema changes. An individual write makes the intended change explicit.",
    },
  ],
};
