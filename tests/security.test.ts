import request from "supertest";
import { createApp } from "../src/app";

describe("security headers (helmet)", () => {
  const app = createApp();

  it("sets standard security headers", async () => {
    const res = await request(app).get("/health");

    expect(res.headers["content-security-policy"]).toBeDefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBeDefined();
  });

  it("does not leak the framework via X-Powered-By", async () => {
    const res = await request(app).get("/health");

    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("rate limiting on /api", () => {
  it("returns 429 with the standard error shape once the limit is exceeded", async () => {
    const app = createApp({ rateLimit: { limit: 3, windowMs: 60_000 } });

    for (let i = 0; i < 3; i += 1) {
      const ok = await request(app).post("/api/calculate").send({ expression: "1 + 1" });
      expect(ok.status).toBe(200);
    }

    const blocked = await request(app).post("/api/calculate").send({ expression: "1 + 1" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toEqual({
      status: 429,
      message: expect.stringContaining("Too many requests"),
    });
  });

  it("does not rate limit /health", async () => {
    const app = createApp({ rateLimit: { limit: 1, windowMs: 60_000 } });

    for (let i = 0; i < 5; i += 1) {
      const res = await request(app).get("/health");
      expect(res.status).toBe(200);
    }
  });
});

describe("input hardening", () => {
  const app = createApp();

  it("rejects bodies over the 10kb JSON limit with 413", async () => {
    const res = await request(app)
      .post("/api/calculate")
      .send({ expression: "1 + 1", padding: "x".repeat(20_000) });

    expect(res.status).toBe(413);
    expect(res.body.error.status).toBe(413);
  });

  it("rejects control characters in the expression", async () => {
    const res = await request(app)
      .post("/api/calculate")
      .send({ expression: "1 + 1\u0007" });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain("unexpected characters");
  });

  it("rejects HTML/script content", async () => {
    const res = await request(app)
      .post("/api/calculate")
      .send({ expression: "<script>alert(1)</script>" });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain("unexpected characters");
  });
});
