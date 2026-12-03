import { describe, it, expect } from "vitest";
import { literalSearch } from "../apps/api/src/utils/search.js";
import {
  parseSource,
  validateRows,
} from "../apps/api/src/validators/import.js";
const run = (model: any, rows: any[], mapping = {}) =>
  validateRows(
    model,
    rows,
    mapping,
    new Set(),
    new Set(),
    new Set(["CUS-42"]),
    new Set(["PRD-8"]),
  );
describe("bounded parser and business validation", () => {
  it("treats search punctuation as literal text", () => {
    for (const input of ["[", ".*", "(a+)+$", "hello?", "a|b"]) {
      const expression = new RegExp(literalSearch(input), "i");
      expect(expression.test(input)).toBe(true);
      expect(expression.test("unrelated")).toBe(false);
    }
  });
  it("parses quoted CSV and JSON without executing content", () => {
    expect(
      parseSource(
        'id,name,email,city\nX,"Park, Elena",e@demo.example,London',
        "csv",
      )[0].name,
    ).toBe("Park, Elena");
    expect(parseSource('[{"id":"X"}]', "json")).toEqual([{ id: "X" }]);
  });
  it("rejects malformed arrays and excessive rows", () => {
    expect(() => parseSource('{"a":1}', "json")).toThrow();
    expect(() =>
      parseSource(
        JSON.stringify(Array.from({ length: 2001 }, () => ({ id: "X" }))),
        "json",
      ),
    ).toThrow();
    expect(() => parseSource("[null]", "json")).toThrow();
  });
  it("maps source names and rejects missing values, invalid email and duplicates", () => {
    const report = run(
      "customer",
      [
        {
          code: "A",
          full: "Elena",
          mail: "elena@demo.example",
          town: "London",
        },
        {
          code: "A",
          full: "Repeat",
          mail: "other@demo.example",
          town: "London",
        },
        { code: "B", full: "", mail: "bad", town: "" },
      ],
      { id: "code", name: "full", email: "mail", city: "town" },
    );
    expect(report.accepted).toBe(1);
    expect(report.rejected).toBe(2);
    expect(report.duplicates).toBe(1);
  });
  it("rejects broken references, fractional cents and invalid calendar dates", () => {
    const rows = [
      {
        id: "O1",
        customerId: "CUS-42",
        productId: "PRD-8",
        quantity: "2",
        totalCents: "19800",
        date: "2026-11-20",
      },
      {
        id: "O2",
        customerId: "MISSING",
        productId: "PRD-8",
        quantity: 1,
        totalCents: 100,
        date: "2026-11-20",
      },
      {
        id: "O3",
        customerId: "CUS-42",
        productId: "PRD-8",
        quantity: 1,
        totalCents: 1.2,
        date: "2026-02-30",
      },
    ];
    expect(run("order", rows).accepted).toBe(1);
    expect(run("order", rows).rejected).toBe(2);
  });
});
