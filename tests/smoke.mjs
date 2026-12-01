import assert from "node:assert/strict";
import worker from "../src/index.js";

const validModelReply = {
  trend: "bullish",
  buy_score: 40,
  sell_score: 30,
  neutral_score: 30,
  score_reason: "Ko‘rinadigan tuzilma ko‘tarilish tomonga og‘gan.",
  market_structure: "Higher highs va higher lows ko‘rinadi.",
  candlestick_observation: "Oxirgi sham aniq emas.",
  visible_indicators: ["RSI"],
  support_resistance: "Aniq zona ko‘rinmadi.",
  uncertainties: ["Rasm kichik."],
  learning_points: ["Bir nechta timeframe bilan solishtiring."]
};

function imageForm(blob) {
  const form = new FormData();
  form.append("image", blob, "chart.png");
  form.append("market", "Gold");
  form.append("symbol", "XAUUSD");
  form.append("timeframe", "H1");
  return form;
}

async function analyze(blob, env = {}) {
  return worker.fetch(new Request("https://local.test/api/analyze", {
    method: "POST",
    body: imageForm(blob)
  }), env);
}

const health = await worker.fetch(
  new Request("https://local.test/api/health"),
  { AI: { run: async () => ({ response: "{}" }) } }
);
assert.equal(health.status, 200);
const healthData = await health.json();
assert.equal(healthData.ok, true);
assert.equal(healthData.aiAvailable, true);

const home = await worker.fetch(new Request("https://local.test/"), {});
assert.equal(home.status, 200);
assert.match(await home.text(), /BEKIUZ TRADE AI/);

const missingImage = await worker.fetch(
  new Request("https://local.test/api/analyze", {
    method: "POST",
    body: new FormData()
  }),
  {}
);
assert.equal(missingImage.status, 400);

const invalidType = await analyze(new Blob(["not an image"], { type: "text/plain" }), {});
assert.equal(invalidType.status, 415);

const oversized = await analyze(
  new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" }),
  {}
);
assert.equal(oversized.status, 413);

let aiCalls = 0;
const success = await analyze(new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }), {
  AI: {
    run: async (model, options) => {
      aiCalls += 1;
      assert.equal(model, "@cf/google/gemma-4-26b-a4b-it");
      assert.equal(options.messages.length, 2);
      return { response: JSON.stringify(validModelReply) };
    }
  }
});
assert.equal(success.status, 200);
assert.equal(aiCalls, 1);
const successBody = await success.json();
assert.equal(successBody.ok, true);
assert.equal(
  successBody.analysis.buyScore + successBody.analysis.sellScore + successBody.analysis.neutralScore,
  100
);
assert.match(successBody.notice, /demo-tahlil/);

const invalidModelReply = await analyze(new Blob([new Uint8Array([1])], { type: "image/png" }), {
  AI: { run: async () => ({ response: "not valid JSON" }) }
});
assert.equal(invalidModelReply.status, 503);

const unauthenticatedTutor = await worker.fetch(
  new Request("https://local.test/api/tutor", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question: "RSI nima?" })
  }),
  {}
);
assert.equal(unauthenticatedTutor.status, 401);

console.log("BEKIUZ TRADE AI smoke and safety checks passed.");
