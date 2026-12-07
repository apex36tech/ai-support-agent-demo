// The hosted function's door: nobody without the shared secret gets as far as the database or the model.
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/vercel.js";

const SECRET = "s".repeat(40);
const call = (authorization?: string, body = '{"question":""}') =>
  POST(new Request("http://agent.test/api/ask", { method: "POST", body, headers: authorization ? { authorization } : {} }));

afterEach(() => vi.unstubAllEnvs());

describe("POST /api/ask", () => {
  it("refuses everyone while the secret is unset or short", async () => {
    vi.stubEnv("AGENT_SHARED_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    vi.stubEnv("AGENT_SHARED_SECRET", "short");
    expect((await call("Bearer short")).status).toBe(401);
  });
  it("refuses a missing or wrong secret", async () => {
    vi.stubEnv("AGENT_SHARED_SECRET", SECRET);
    expect((await call()).status).toBe(401);
    expect((await call(`Bearer ${SECRET}x`)).status).toBe(401);
  });
  it("accepts the right secret, then checks the message", async () => {
    vi.stubEnv("AGENT_SHARED_SECRET", SECRET);
    expect((await call(`Bearer ${SECRET}`)).status).toBe(400);
    expect((await call(`Bearer ${SECRET}`, "x".repeat(5000))).status).toBe(413);
  });
});
