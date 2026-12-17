import type { FocusRule, QuizGeneration, QuizGenerator } from "../../src/application/ports/quiz-generator.ts";
import type { HouseRules } from "../../src/domain/house-rules.ts";

export class StubQuizGenerator implements QuizGenerator {
    calls = 0;
    readonly focuses: (readonly FocusRule[] | undefined)[] = [];

    constructor(private readonly answers: readonly (QuizGeneration | Error)[]) {}

    async generate(_houseRules: HouseRules, focus?: readonly FocusRule[]): Promise<QuizGeneration> {
        const answer = this.answers[this.calls];
        this.calls += 1;
        this.focuses.push(focus);
        if (answer === undefined) throw new Error("No canned generation left");
        if (answer instanceof Error) throw answer;
        return answer;
    }
}
