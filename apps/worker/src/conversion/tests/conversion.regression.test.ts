import test from "node:test";
import assert from "node:assert/strict";
import { normalizePlannerOutput } from "../ai/planner.js";
import { validatePlan } from "../validators/instruction.validator.js";
import { InstructionCaseSchema } from "../schemas/instruction.schema.js";
import { convertPipelineData } from "../processors/conversion.processor.js";

const emptyPlannerFields = {
  verificationRequirements: [],
  unmappableSteps: [],
  clarificationQuestions: [],
  notes: [],
};

test("normalizes action sourceStep metadata and supplies a safe description", () => {
  const sourceSteps = Array.from({ length: 10 }, (_, index) => `Click button ${index + 1}`);
  const plan = normalizePlannerOutput({
    ...emptyPlannerFields,
    actions: sourceSteps.map((sourceStep) => ({
      type: "click",
      locator: { strategy: "role", value: "button", name: "Submit" },
      sourceStep,
    })),
    assertions: [],
  }, "Email");

  assert.equal(plan.actions.length, 10);
  assert.equal(plan.actions[0]?.sourceStep, "Click button 1");
  assert.equal(plan.actions[0]?.description, "Perform the source step: Click button 1");
});

test("normalizes assertion sourceStep metadata and supplies a safe description", () => {
  const sourceSteps = Array.from({ length: 13 }, (_, index) => `Verify expected result ${index + 1}`);
  const plan = normalizePlannerOutput({
    ...emptyPlannerFields,
    actions: [],
    assertions: sourceSteps.map((sourceStep) => ({
      type: "visible",
      locator: { strategy: "text", value: "Confirmation" },
      sourceStep,
    })),
  }, "Email");

  assert.equal(plan.assertions.length, 13);
  assert.equal(plan.assertions[0]?.sourceStep, "Verify expected result 1");
  assert.equal(
    plan.assertions[0]?.description,
    "Verify the expected result for the source step: Verify expected result 1",
  );
});

test("fills missing descriptions without removing strict validation", () => {
  const plan = normalizePlannerOutput({
    ...emptyPlannerFields,
    actions: [{
      type: "fill",
      locator: { strategy: "label", value: "Email address" },
      value: "qa@example.com",
      description: "   ",
      sourceStep: "   ",
    }],
    assertions: [{
      type: "url",
      expected: "/confirmation",
      match: "contains",
    }],
  }, "Email");

  assert.equal(plan.actions[0]?.description, "Fill the specified field with the supplied value.");
  assert.equal(plan.actions[0]?.sourceStep, undefined);
  assert.equal(plan.assertions[0]?.description, "Verify the current URL against the expected URL.");
  assert.throws(() => normalizePlannerOutput({
    ...emptyPlannerFields,
    actions: [{ type: "click", locator: { strategy: "text", value: "Submit" }, unexpected: true }],
    assertions: [],
  }, "Email"));
});

test("supports WebRTC source cases with both conversation and Playwright adapters", () => {
  const plan = normalizePlannerOutput({
    ...emptyPlannerFields,
    actions: [{ type: "sendMessage", message: "I need help", transport: "text" }],
    assertions: [{
      type: "conversationBehavior",
      expectedBehavior: "The bot acknowledges the request.",
      evaluator: "semantic",
      evidence: "conversation_transcript",
      passCriteria: ["The bot acknowledges the request."],
      failCriteria: ["The bot does not acknowledge the request."],
    }],
  }, "WebRTC");

  const validation = validatePlan(plan, "The bot acknowledges the request.", "WebRTC");
  assert.deepEqual(validation.requiredAdapters, ["playwright", "conversation", "semantic_evaluator"]);
  assert.equal(plan.actions[0]?.type === "sendMessage" ? plan.actions[0].transport : null, "webrtc");
});

test("does not infer WebRTC from generic voice or phone channel labels", () => {
  const plan = normalizePlannerOutput({
    ...emptyPlannerFields,
    actions: [{ type: "sendMessage", message: "I need help", transport: "webrtc" }],
    assertions: [],
  }, "Voice");

  assert.equal(plan.actions[0]?.type === "sendMessage" ? plan.actions[0].transport : null, "unknown");
  const validation = validatePlan(plan, "The request is received.", "Voice");
  assert.deepEqual(validation.requiredAdapters, ["conversation"]);
  assert.equal(validation.status, "NEEDS_CLARIFICATION");
});

test("keeps Email browser workflows on the Playwright adapter", () => {
  const plan = normalizePlannerOutput({
    ...emptyPlannerFields,
    actions: [{
      type: "click",
      locator: { strategy: "role", value: "button", name: "Submit" },
    }],
    assertions: [{
      type: "visible",
      locator: { strategy: "text", value: "Confirmation" },
    }],
  }, "Email");

  const validation = validatePlan(plan, "The confirmation is displayed.", "Email");
  assert.deepEqual(validation.requiredAdapters, ["playwright"]);
  assert.equal(validation.status, "READY");
});

test("accepts CONVERSION_ERROR as a non-executable conversion status", () => {
  const parsed = InstructionCaseSchema.parse({
    testCaseId: "TC-TEST-001",
    sourceSheet: "Test",
    sourceRow: 2,
    channel: "Email",
    actorRole: "Agent",
    scenario: "Test scenario",
    preCondition: null,
    sourceTestSteps: "Click Submit",
    executionProfile: { mode: "browser", conversationTransport: null },
    status: "CONVERSION_ERROR",
    actions: [],
    assertions: [],
    verificationRequirements: [],
    unmappableSteps: [],
    clarificationQuestions: ["Retry conversion after resolving the service issue."],
    notes: ["OpenAI service unavailable."],
    defaultAssertionApplied: false,
    requiredAdapters: [],
  });

  assert.equal(parsed.status, "CONVERSION_ERROR");
});


test("classifies missing AI configuration as CONVERSION_ERROR, not INVALID", async () => {
  const previousApiKey = process.env.OPENAI_API_KEY;
  const previousModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = "";
  process.env.OPENAI_MODEL = "";

  try {
    const result = await convertPipelineData({
      inputFile: "regression.pipeline.json",
      cases: [{
        sourceSheet: "Regression",
        sourceRow: 2,
        testCaseId: "TC-CONVERSION-ERROR-001",
        channel: "Email",
        actorRole: "Agent",
        testSteps: "Open the application",
        expectedOutput: "The application is displayed",
        classification: "READY_FOR_PLANNING",
      }],
    });

    assert.equal(result.instructions[0]?.status, "CONVERSION_ERROR");
    assert.equal(result.report.conversionErrors, 1);
    assert.equal(result.report.invalid, 0);
    assert.equal(result.report.errors[0]?.status, "CONVERSION_ERROR");
  } finally {
    if (previousApiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousApiKey;
    if (previousModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = previousModel;
  }
});
