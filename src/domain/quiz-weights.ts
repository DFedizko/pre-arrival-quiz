export class QuizWeights {
    static readonly FIRST_WEIGHT = 1;
    static readonly GROWTH_RATE = 1.1;

    static forQuestionCount(questionCount: number): readonly number[] {
        return Array.from({ length: questionCount }, (_, index) => QuizWeights.weightAt(index));
    }

    static weightAt(questionIndex: number): number {
        return QuizWeights.FIRST_WEIGHT * QuizWeights.GROWTH_RATE ** questionIndex;
    }
}
