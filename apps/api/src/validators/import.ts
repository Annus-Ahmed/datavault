import { z } from "zod";
import { parse } from "csv-parse/sync";
export const modelNames = ["customer", "product", "order"] as const;
export type ModelName = (typeof modelNames)[number];
export const fields: Record<ModelName, string[]> = {
  customer: ["id", "name", "email", "city"],
  product: ["id", "name", "priceCents"],
  order: ["id", "customerId", "productId", "quantity", "totalCents", "date"],
};
export const requestSchema = z.object({
  model: z.enum(modelNames),
  content: z.string().min(1).max(2_000_000),
  format: z.enum(["csv", "json"]),
  mapping: z.record(z.string(), z.string()).default({}),
});
const integer = z.preprocess(
  (v) => (typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v),
  z.number().int().safe().nonnegative(),
);
const id = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);
export const schemas = {
  customer: z.object({
    id,
    name: z.string().trim().min(1).max(120),
    email: z
      .email()
      .max(180)
      .transform((v) => v.toLowerCase()),
    city: z.string().trim().min(1).max(80),
  }),
  product: z.object({
    id,
    name: z.string().trim().min(1).max(120),
    priceCents: integer,
  }),
  order: z.object({
    id,
    customerId: id,
    productId: id,
    quantity: integer.pipe(z.number().min(1).max(10000)),
    totalCents: integer,
    date: z
      .string()
      .refine(
        (v) =>
          /^\d{4}-\d{2}-\d{2}$/.test(v) &&
          !Number.isNaN(Date.parse(v)) &&
          new Date(v).toISOString().startsWith(v),
        "Invalid calendar date",
      ),
  }),
};
export function parseSource(
  content: string,
  format: "csv" | "json",
): Record<string, unknown>[] {
  const rows =
    format === "csv"
      ? parse(content, {
          columns: true,
          bom: true,
          skip_empty_lines: true,
          max_record_size: 20000,
          relax_column_count: false,
        })
      : JSON.parse(content);
  if (
    !Array.isArray(rows) ||
    rows.length === 0 ||
    rows.length > 2000 ||
    rows.some((r) => !r || Array.isArray(r) || typeof r !== "object")
  )
    throw new Error("Provide 1–2,000 object records.");
  return rows;
}
export function validateRows(
  model: ModelName,
  rows: Record<string, unknown>[],
  mapping: Record<string, string>,
  existing: Set<string>,
  emails: Set<string>,
  customers: Set<string>,
  products: Set<string>,
) {
  const valid: Record<string, any>[] = [];
  const errors: {
    row: number;
    messages: string[];
    record: Record<string, unknown>;
  }[] = [];
  let duplicates = 0;
  rows.forEach((row, i) => {
    const mapped = Object.fromEntries(
      fields[model].map((f) => [f, row[mapping[f] || f]]),
    );
    const result = schemas[model].safeParse(mapped);
    const messages = result.success
      ? []
      : result.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`);
    if (result.success) {
      const d = result.data as Record<string, any>;
      if (existing.has(d.id) || (model === "customer" && emails.has(d.email))) {
        messages.push("Duplicate record");
        duplicates++;
      }
      if (
        model === "order" &&
        (!customers.has(d.customerId) || !products.has(d.productId))
      )
        messages.push("Broken customer or product reference");
      if (!messages.length) {
        valid.push(d);
        existing.add(d.id);
        if (model === "customer") emails.add(d.email);
      }
    }
    if (messages.length) errors.push({ row: i + 2, messages, record: row });
  });
  return {
    valid,
    errors,
    total: rows.length,
    duplicates,
    accepted: valid.length,
    rejected: errors.length,
  };
}
