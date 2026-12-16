import type { Attempt } from "./attempt.ts";
import { FinalScore } from "./final-score.ts";
import { Question } from "./question.ts";
import type { Quiz } from "./quiz.ts";
import { QuizWeights } from "./quiz-weights.ts";

export class CombinedResult {
    static readonly PASS_THRESHOLD = 0.8;

    private constructor(
        readonly score: number,
        readonly percentage: number,
        readonly passed: boolean,
        readonly missedQuestionIds: readonly string[],
    ) {
        Object.freeze(this.missedQuestionIds);
        Object.freeze(this);
    }

    static create(quiz: Quiz, attempts: readonly Attempt[]): CombinedResult {
        const latestPoints = CombinedResult.collectLatestPoints(attempts);
        const pointsOf = ({ id }: Question) => latestPoints.get(id) ?? Question.NO_POINTS;
        const { value, percentage } = FinalScore.create(
            quiz.questions.map((question, index) => ({
                weight: QuizWeights.weightAt(index),
                score: pointsOf(question),
            })),
        );
        const missed = quiz.questions.filter((question) => pointsOf(question) < Question.MAX_POINTS);
        const passed = percentage >= CombinedResult.PASS_THRESHOLD * FinalScore.FULL_PERCENTAGE;
        return new CombinedResult(
            value,
            percentage,
            passed,
            missed.map(({ id }) => id),
        );
    }

    private static collectLatestPoints(attempts: readonly Attempt[]): ReadonlyMap<string, number> {
        const answers = attempts
            .toSorted((first, second) => first.number - second.number)
            .flatMap(({ result }) => result?.answers ?? []);
        return new Map(answers.map(({ questionId, points }) => [questionId, points]));
    }
}
