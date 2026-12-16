import { Quiz } from "../../../src/domain/quiz.ts";
import { HARBOR_LOFTS_QUESTIONS } from "../../__fixtures__/generated-quizzes.fixture.ts";
import { HOUSE_RULES } from "./house-rules.fixture.ts";

export const QUIZ_MODELS = { generatedBy: "stub/old-generator", judgedBy: "stub/old-judge" };

export const buildQuiz = (buildingId: string, version: number, houseRules = HOUSE_RULES) =>
    Quiz.create({ buildingId, version, houseRules, ...QUIZ_MODELS, candidates: HARBOR_LOFTS_QUESTIONS }).quiz;
