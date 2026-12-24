import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import axios from "axios";
import ts from "typescript";

// Exercise the real Axios interceptors without a browser or a live account.
const { outputText } = ts.transpileModule(
  readFileSync(new URL("../src/api/client.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } },
);

function harness({ token = "old-token", expired = true, status = 200 } = {}) {
  const requests = [];
  let logouts = 0;
  const state = {
    token,
    isTokenExpired: () => expired,
    logout: () => {
      logouts++;
      state.token = null;
    },
  };
  const exports = {};
  runInNewContext(outputText, {
    exports,
    window: { location: { pathname: "/login" } },
    require(name) {
      if (name === "axios") return axios;
      if (name === "@/lib/constants") return { API_BASE_URL: "" };
      if (name === "@/stores/authStore") {
        return { useAuthStore: { getState: () => state } };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  const client = exports.default;
  client.defaults.adapter = async (config) => {
    requests.push(config);
    const response = { data: {}, status, statusText: "", headers: {}, config };
    if (status >= 400) {
      throw new axios.AxiosError("Request failed", "ERR_BAD_REQUEST", config, null, response);
    }
    return response;
  };
  return { client, requests, state, logouts: () => logouts };
}

for (const endpoint of ["login", "register"]) {
  for (const expired of [true, false]) {
    test(`${endpoint} reaches the API on the first attempt with a ${expired ? "stale" : "valid"} saved token`, async () => {
      const h = harness({ expired });
      await h.client.post(`/api/v1/auth/${endpoint}`, {
        email: "user@example.com", password: "test-only",
      });
      assert.equal(h.requests.length, 1);
      assert.equal(h.requests[0].headers.Authorization, undefined);
      assert.equal(h.logouts(), 0);
    });
  }
}

test("a fresh visitor can log in without a saved token", async () => {
  const h = harness({ token: null });
  await h.client.post("/api/v1/auth/login", {});
  assert.equal(h.requests.length, 1);
  assert.equal(h.logouts(), 0);
});

test("an expired session still blocks protected requests and clears the session", async () => {
  const h = harness();
  await assert.rejects(h.client.get("/api/v1/auth/me"), axios.isCancel);
  assert.equal(h.requests.length, 0);
  assert.equal(h.logouts(), 1);
  assert.equal(h.state.token, null);
});

test("a valid session still authenticates protected requests", async () => {
  const h = harness({ token: "current-token", expired: false });
  await h.client.get("/api/v1/auth/me");
  assert.equal(h.requests[0].headers.Authorization, "Bearer current-token");
});

test("incorrect credentials reach the backend and preserve its error response", async () => {
  const h = harness({ status: 401 });
  await assert.rejects(h.client.post("/api/v1/auth/login", {}), (err) => {
    assert.equal(err.response.status, 401);
    return true;
  });
  assert.equal(h.requests.length, 1);
});
