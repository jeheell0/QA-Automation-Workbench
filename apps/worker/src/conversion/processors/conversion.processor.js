import { PipelineInputSchema, InstructionCaseSchema } from "../schemas/instruction.schema.js";
import { planTestCase, PlannerOutputError } from "../ai/planner.js";
import { validatePlan } from "../validators/instruction.validator.js";
import { toPlannerInput } from "../utils/test-case.mapper.js";
function deriveExecutionProfile(channel, actions, assertions) {
    const channelValue = channel?.toLowerCase() ?? "";
    const hasBrowserWork = actions.some((action) => ["navigate", "click", "fill", "select", "check", "uncheck", "press", "hover", "waitFor"].includes(action.type))
        || assertions.some((assertion) => ["visible", "hidden", "text", "url", "enabled", "disabled", "value"].includes(assertion.type));
    const hasConversationWork = actions.some((action) => action.type === "sendMessage" || action.type === "expectResponse")
        || assertions.some((assertion) => assertion.type === "conversationResponse" || assertion.type === "conversationBehavior");
    let conversationTransport = null;
    if (hasConversationWork) {
        if (/\bweb\s*rtc\b/.test(channelValue))
            conversationTransport = "webrtc";
        else if (/text|chat|messag/.test(channelValue))
            conversationTransport = "text";
    }
    const mode = hasBrowserWork && hasConversationWork
        ? "hybrid"
        : hasConversationWork
            ? "conversation"
            : "browser";
    return { mode, conversationTransport };
}
export async function convertPipelineData(raw, onProgress, limit) {
    const input = PipelineInputSchema.parse(raw);
    const eligible = input.cases.filter((item) => item.classification === "READY_FOR_PLANNING");
    const skipped = input.cases.filter((item) => item.classification === "SKIPPED_ALREADY_PASSED");
    const manualReview = input.cases.filter((item) => item.classification === "NEEDS_MANUAL_REVIEW");
    if (eligible.length === 0)
        throw new Error("No READY_FOR_PLANNING test cases were found in the pipeline JSON.");
    const selectedCases = limit && limit > 0 ? eligible.slice(0, limit) : eligible;
    const instructions = [];
    const errors = [];
    for (const [index, testCase] of selectedCases.entries()) {
        onProgress?.(`Converting ${index + 1}/${selectedCases.length}: ${testCase.testCaseId}`);
        const base = {
            testCaseId: testCase.testCaseId,
            sourceSheet: testCase.sourceSheet,
            sourceRow: testCase.sourceRow,
            channel: testCase.channel ?? null,
            actorRole: testCase.actorRole ?? null,
            scenario: testCase.testScenario ?? null,
            preCondition: testCase.preCondition ?? null,
            sourceTestSteps: testCase.testSteps ?? "",
        };
        if (!testCase.testSteps?.trim()) {
            instructions.push(InstructionCaseSchema.parse({
                ...base,
                executionProfile: { mode: "browser", conversationTransport: null },
                status: "NEEDS_CLARIFICATION",
                actions: [],
                assertions: [],
                verificationRequirements: [],
                unmappableSteps: [],
                clarificationQuestions: ["Please provide the test steps for this test case."],
                requiredAdapters: [],
                notes: ["Test Steps is empty; no executable actions were generated."],
                defaultAssertionApplied: false,
            }));
            continue;
        }
        try {
            const plan = await planTestCase(toPlannerInput(testCase));
            const validation = validatePlan(plan, testCase.expectedOutput ?? null, testCase.channel ?? null);
            const executionProfile = deriveExecutionProfile(testCase.channel ?? null, plan.actions, plan.assertions);
            const result = {
                ...base,
                executionProfile,
                status: validation.status,
                actions: plan.actions,
                assertions: plan.assertions,
                verificationRequirements: plan.verificationRequirements,
                unmappableSteps: plan.unmappableSteps,
                clarificationQuestions: plan.clarificationQuestions,
                requiredAdapters: validation.requiredAdapters,
                notes: [...new Set([...plan.notes, ...validation.issues])],
                defaultAssertionApplied: false,
            };
            instructions.push(InstructionCaseSchema.parse(result));
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            const invalidPlannerOutput = error instanceof PlannerOutputError;
            const failureStatus = invalidPlannerOutput ? "INVALID" : "CONVERSION_ERROR";
            errors.push({ testCaseId: testCase.testCaseId, error: message, status: failureStatus });
            instructions.push(InstructionCaseSchema.parse({
                ...base,
                executionProfile: { mode: "browser", conversationTransport: null },
                status: failureStatus,
                actions: [],
                assertions: [],
                verificationRequirements: [],
                unmappableSteps: [],
                clarificationQuestions: invalidPlannerOutput
                    ? ["The AI planner returned malformed or schema-invalid output. Correct the planner output or schema compatibility, then retry conversion."]
                    : ["Conversion could not complete because of an AI service, configuration, or infrastructure error. Resolve the operational issue and retry conversion."],
                requiredAdapters: [],
                notes: [message],
                defaultAssertionApplied: false,
            }));
        }
    }
    const readyCount = instructions.filter((item) => item.status === "READY").length;
    const clarificationCount = instructions.filter((item) => item.status === "NEEDS_CLARIFICATION").length;
    const unsupportedCount = instructions.filter((item) => item.status === "UNSUPPORTED").length;
    const invalidCount = instructions.filter((item) => item.status === "INVALID").length;
    const conversionErrorCount = instructions.filter((item) => item.status === "CONVERSION_ERROR").length;
    const generatedAt = new Date().toISOString();
    return {
        instructions,
        report: {
            contractVersion: 4,
            sourceFile: input.inputFile ?? null,
            sourceProcessedAt: input.processedAt ?? null,
            generatedAt,
            totalPipelineCases: input.cases.length,
            skippedAlreadyPassed: skipped.length,
            excludedFromPlanningManualReview: manualReview.length,
            eligibleForConversion: eligible.length,
            processedThisRun: selectedCases.length,
            remainingEligible: eligible.length - selectedCases.length,
            convertedReady: readyCount,
            needsClarification: clarificationCount,
            unsupported: unsupportedCount,
            invalid: invalidCount,
            conversionErrors: conversionErrorCount,
            errors,
            cases: instructions.map((item) => ({
                testCaseId: item.testCaseId,
                sourceSheet: item.sourceSheet,
                sourceRow: item.sourceRow,
                status: item.status,
                executionProfile: item.executionProfile,
                requiredAdapters: item.requiredAdapters,
                verificationRequirements: item.verificationRequirements,
                clarificationQuestions: item.clarificationQuestions,
                issues: item.notes,
            })),
        },
    };
}
//# sourceMappingURL=conversion.processor.js.map