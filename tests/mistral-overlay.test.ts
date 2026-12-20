import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import type { Api, Model } from "@earendil-works/pi-ai";
import { type ExtensionAPI, ModelRuntime } from "@earendil-works/pi-coding-agent";

import mistralSubscriptionExtension from "../extensions/mistral-subscription/index.ts";
import { subscriptionModels } from "../src/mistral-overlay.ts";
import { MODELS } from "../src/models.ts";

const KEY = ["placeholder", "test", "key"].join("-");

async function withRuntime<T>(
  credentials: Record<string, unknown>,
  run: (runtime: ModelRuntime) => Promise<T>,
  extended = true,
  modelsConfig?: unknown,
): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "pi-mistral-"));
  try {
    await writeFile(join(dir, "auth.json"), JSON.stringify(credentials));
    if (modelsConfig) await writeFile(join(dir, "models.json"), JSON.stringify(modelsConfig));
    const runtime = await ModelRuntime.create({
      authPath: join(dir, "auth.json"),
      modelsPath: join(dir, "models.json"),
      catalogBaseUrl: "http://127.0.0.1:9",
    });
    if (extended) {
      mistralSubscriptionExtension({
        registerProvider: (id: string, config: Parameters<ModelRuntime["registerProvider"]>[1]) =>
          runtime.registerProvider(id, config),
        registerCommand: () => {},
        on: () => {},
      } as unknown as ExtensionAPI);
    }
    await runtime.refresh({ allowNetwork: false });
    return await run(runtime);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const oauth = { type: "oauth", access: KEY, refresh: "mistral-browser-sign-in", expires: 4_102_444_800_000 };
const ids = (models: readonly Model<Api>[]) => models.map((model) => model.id);

function model(id: string): Model<Api> {
  return {
    id,
    name: id,
    api: "mistral-conversations",
    provider: "mistral",
    baseUrl: "https://api.mistral.ai",
    reasoning: true,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 1_000_000,
    maxTokens: 262_144,
  } as Model<Api>;
}

test("removes the hidden IDs and preserves the entries Pi provided", () => {
  const visible = ["mistral-large-4", "mistral-5-flash", "mistral-5-nano", "zai-glm-5-4"].map(model);
  const models = subscriptionModels([model("pixtral-large-latest"), ...visible, model("labs-leanstral-1-5-1")]);

  assert.deepEqual(models, visible);
  for (const [index, original] of visible.entries()) {
    assert.equal(models[index], original);
  }
});

test("does not add models that Pi's catalog omits", () => {
  const original = model("mistral-small-latest");
  assert.deepEqual(subscriptionModels([original]), [original]);
  assert.deepEqual(subscriptionModels([]), []);
});

// Newer Pi catalogs no longer list the blocked IDs, so add one to prove the filter runs.
const blocked = "pixtral-large-latest";
const { provider: _, ...blockedModel } = model(blocked);
const withBlocked = { providers: { mistral: { models: [blockedModel] } } };

test("API-key use of the built-in provider stays exactly as Pi ships it", async () => {
  const credentials = { mistral: { type: "api_key", key: KEY } };
  const list = async (runtime: ModelRuntime) => [...runtime.getModels("mistral")];
  const plain = await withRuntime(credentials, list, false, withBlocked);
  const extended = await withRuntime(credentials, list, true, withBlocked);
  assert.ok(ids(plain).includes(blocked));
  assert.deepEqual(extended, plain);
});

test("a browser sign-in filters Pi's catalog without changing visible model metadata", async () => {
  const plain = await withRuntime(
    { mistral: { type: "api_key", key: KEY } },
    async (runtime) => [...runtime.getModels("mistral")],
    true,
    withBlocked,
  );
  assert.ok(ids(plain).includes(blocked));

  await withRuntime(
    { mistral: oauth },
    async (runtime) => {
      const signedIn = runtime.getModels("mistral");
      assert.ok(signedIn.length > 0);
      assert.ok(!ids(signedIn).includes(blocked));
      assert.deepEqual(signedIn, subscriptionModels(plain));
      assert.equal(runtime.isUsingSubscription("mistral"), true);
    },
    true,
    withBlocked,
  );
});

// Regression: removing this provider moves saved defaults and resumed sessions
// to another provider or model without telling the user.
test("the deprecated provider keeps existing logins and model names working", async () => {
  await withRuntime({ "mistral-subscription": oauth }, async (runtime) => {
    const models = ids(runtime.getModels("mistral-subscription"));
    assert.ok(models.includes("zai-glm-5-3"));
    assert.ok(models.includes("mistral-medium-latest"), "was only offered by the removed catalog refresh");
    assert.ok((await runtime.getAvailable("mistral-subscription")).length > 0);
    assert.equal(runtime.isUsingSubscription("mistral-subscription"), true);
  });
});

test("the deprecation warning only names models Pi lists under mistral", async () => {
  const handlers = new Map<string, (event: unknown, ctx: unknown) => void>();
  mistralSubscriptionExtension({
    registerProvider: () => {},
    registerCommand: () => {},
    on: (name: string, handler: (event: unknown, ctx: unknown) => void) => handlers.set(name, handler),
  } as unknown as ExtensionAPI);
  const listed = await withRuntime({ mistral: oauth }, async (runtime) => ids(runtime.getModels("mistral")));

  for (const { id } of MODELS) {
    const messages: string[] = [];
    handlers.get("model_select")?.(
      { model: { id, provider: "mistral-subscription" } },
      { ui: { notify: (message: string) => messages.push(message) } },
    );
    const replacement = messages[0]?.match(/use mistral\/(\S+)\.$/)?.[1];
    assert.ok(replacement && listed.includes(replacement), `${id} -> ${replacement}`);
  }
});
