import { HouseRulesUnavailableError } from "../../../../../src/application/errors/house-rules-unavailable-error.ts";
import { GenerateQuiz } from "../../../../../src/application/use-cases/generate-quiz.ts";
import type { HouseRules } from "../../../../../src/domain/house-rules.ts";
import type { Quiz } from "../../../../../src/domain/quiz.ts";
import { HARBOR_LOFTS_QUESTIONS } from "../../../../__fixtures__/generated-quizzes.fixture.ts";
import { type AnswerBody, toShownAnswers } from "../../../../__fixtures__/shown-answers.fixture.ts";
import { HOUSE_RULES } from "../../../__fixtures__/house-rules.fixture.ts";
import { buildQuiz } from "../../../__fixtures__/quizzes.fixture.ts";
import { InMemoryAttemptRepository } from "../__fakes__/in-memory-attempt-repository.fake.ts";
import { InMemoryQuizRepository } from "../__fakes__/in-memory-quiz-repository.fake.ts";
import { StubBuildingCatalog } from "../__stubs__/building-catalog.stub.ts";
import { StubHouseRulesSource } from "../__stubs__/house-rules-source.stub.ts";
import { StubQuestionJudge } from "../../../../__stubs__/question-judge.stub.ts";
import { StubQuizGenerator } from "../../../../__stubs__/quiz-generator.stub.ts";

export const BUILDING = { id: "harbor-lofts", name: "Harbor Lofts", houseRulesUrl: "https://example.test/harbor.md" };
export const GUEST = "guest-0042";
export const NOW = new Date("2026-12-16T10:00:00.000Z");
export const QUIZ = buildQuiz(BUILDING.id, 1);
export const UNREACHABLE = new HouseRulesUnavailableError("HTTP 500", BUILDING.houseRulesUrl);

export const shownOnQuiz = (answers: readonly AnswerBody[]) =>
    toShownAnswers(HARBOR_LOFTS_QUESTIONS, QUIZ.questions, answers);

export const ALL_RIGHT = shownOnQuiz([
    { questionId: "q1", optionIds: ["A"] },
    { questionId: "q2", optionIds: ["A"] },
    { questionId: "q3", optionIds: ["A", "C"] },
    { questionId: "q4", optionIds: ["A"] },
    { questionId: "q5", optionIds: ["A"] },
    { questionId: "q6", optionIds: ["B", "D"] },
]);

export const TWO_MISSED = shownOnQuiz([
    { questionId: "q1", optionIds: ["B"] },
    { questionId: "q2", optionIds: ["A"] },
    { questionId: "q3", optionIds: ["A"] },
    { questionId: "q4", optionIds: ["A"] },
    { questionId: "q5", optionIds: ["A"] },
    { questionId: "q6", optionIds: ["B", "D"] },
]);

type Scenario = {
    readonly saved?: readonly Quiz[];
    readonly houseRules?: HouseRules | Error;
};

export const arrangeAttempts = ({ saved = [QUIZ], houseRules = HOUSE_RULES }: Scenario = {}) => {
    const quizzes = new InMemoryQuizRepository();
    quizzes.saved.push(...saved);
    const attempts = new InMemoryAttemptRepository();
    const generateQuiz = new GenerateQuiz(
        new StubBuildingCatalog([BUILDING]),
        new StubHouseRulesSource(houseRules),
        new StubQuizGenerator([]),
        new StubQuestionJudge(),
        quizzes,
    );
    return { quizzes, attempts, generateQuiz, now: () => NOW };
};
