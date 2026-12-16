import type {
    QuestionJudge,
    QuestionJudgement,
    QuestionsToJudge,
} from "../../../../../src/application/ports/question-judge.ts";

export class StubQuestionJudge implements QuestionJudge {
    static readonly MODEL_NAME = "stub/judge";
    static readonly REJECTION_REASON = "Not supported by the house rules";

    private readonly answer: readonly number[] | Error;
    readonly received: QuestionsToJudge[] = [];

    constructor(rejectedIndexes: readonly number[] | Error = []) {
        this.answer = rejectedIndexes;
    }

    async judge(questions: QuestionsToJudge): Promise<QuestionJudgement> {
        this.received.push(questions);
        if (this.answer instanceof Error) throw this.answer;
        const rejectedIndexes = this.answer;
        return {
            modelName: StubQuestionJudge.MODEL_NAME,
            supportedIndexes: questions.candidates.flatMap((_, index) =>
                rejectedIndexes.includes(index) ? [] : [index],
            ),
            rejected: rejectedIndexes.map((index) => ({ index, reason: StubQuestionJudge.REJECTION_REASON })),
        };
    }
}
