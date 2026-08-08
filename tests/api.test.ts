import { Express } from "express";
import request from "supertest";
import { createApp } from "../src/app";

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

let app: Express;

beforeAll(() => {
  app = createApp();
});

describe("GET /health", () => {
  it("returns ok", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("POST /api/calculate", () => {
  function calculate(body: unknown) {
    return request(app).post("/api/calculate").send(body as object);
  }

  describe("valid expressions", () => {
    it("evaluates with operator precedence", async () => {
      const res = await calculate({ expression: "2 + 3 * 4" });

      expect(res.status).toBe(200);
      expect(res.body.result).toBe(14);
      expect(res.body.expression).toBe("2 + 3 * 4");
      expect(res.body.timestamp).toMatch(ISO_TIMESTAMP);
    });

    it("evaluates parentheses", async () => {
      const res = await calculate({ expression: "(1 + 2) / 4" });

      expect(res.status).toBe(200);
      expect(res.body.result).toBe(0.75);
    });

    it("accepts the calculator UI symbols × ÷ −", async () => {
      const res = await calculate({ expression: "3 × 5 − 10 ÷ 4" });

      expect(res.status).toBe(200);
      expect(res.body.result).toBe(12.5);
    });

    it("handles unary minus", async () => {
      const res = await calculate({ expression: "-5 + 2" });

      expect(res.status).toBe(200);
      expect(res.body.result).toBe(-3);
    });

    it("handles nested unary and parentheses", async () => {
      const res = await calculate({ expression: "-(2 + 3) * -2" });

      expect(res.status).toBe(200);
      expect(res.body.result).toBe(10);
    });

    it("handles decimals", async () => {
      const res = await calculate({ expression: "0.1 + 0.2" });

      expect(res.status).toBe(200);
      expect(res.body.result).toBeCloseTo(0.3);
    });

    it("handles modulo", async () => {
      const res = await calculate({ expression: "10 % 3" });

      expect(res.status).toBe(200);
      expect(res.body.result).toBe(1);
    });

    it("trims surrounding whitespace in the echoed expression", async () => {
      const res = await calculate({ expression: "  1 + 1  " });

      expect(res.status).toBe(200);
      expect(res.body.expression).toBe("1 + 1");
    });
  });

  describe("invalid expressions return 400", () => {
    async function expectInvalid(body: unknown, messagePart: string) {
      const res = await calculate(body);

      expect(res.status).toBe(400);
      expect(res.body.error.status).toBe(400);
      expect(res.body.error.message).toContain(messagePart);
    }

    it("rejects division by zero", async () => {
      await expectInvalid({ expression: "5 / 0" }, "division by zero");
    });

    it("rejects division by zero inside a larger expression", async () => {
      await expectInvalid({ expression: "1 + 2 / (3 - 3)" }, "division by zero");
    });

    it("rejects modulo by zero", async () => {
      await expectInvalid({ expression: "5 % 0" }, "division by zero");
    });

    it("rejects unknown characters", async () => {
      await expectInvalid({ expression: "2 + abc" }, "unexpected character");
    });

    it("rejects a missing expression field", async () => {
      await expectInvalid({}, "must be a string");
    });

    it("rejects a non-string expression", async () => {
      await expectInvalid({ expression: 42 }, "must be a string");
    });

    it("rejects an empty expression", async () => {
      await expectInvalid({ expression: "   " }, "empty");
    });

    it("rejects malformed numbers", async () => {
      await expectInvalid({ expression: "1.2.3 + 1" }, "malformed number");
    });

    it("rejects unbalanced parentheses", async () => {
      await expectInvalid({ expression: "(1 + 2" }, "missing closing parenthesis");
    });

    it("rejects trailing garbage", async () => {
      await expectInvalid({ expression: "1 + 2 )" }, "trailing");
    });

    it("rejects operators with no operand", async () => {
      await expectInvalid({ expression: "1 +" }, "unexpected end");
    });

    it("rejects expressions over the length limit", async () => {
      await expectInvalid({ expression: `1${" + 1".repeat(60)}` }, "exceeds 200 characters");
    });

    it("rejects malformed JSON bodies", async () => {
      const res = await request(app)
        .post("/api/calculate")
        .set("Content-Type", "application/json")
        .send("not json");

      expect(res.status).toBe(400);
      expect(res.body.error.status).toBe(400);
    });
  });
});

describe("unknown routes", () => {
  it("returns a 404 through the centralized handler", async () => {
    const res = await request(app).get("/nope");

    expect(res.status).toBe(404);
    expect(res.body.error.status).toBe(404);
    expect(res.body.error.message).toContain("Not found");
  });
});
