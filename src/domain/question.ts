import { DomainError } from "./domain-error.ts";

export type QuestionOption = {
    readonly id: string;
    readonly text: string;
};

export type QuestionProps = {
    readonly id: string;
    readonly options: readonly QuestionOption[];
    readonly correctOptionIds: readonly string[];
};

export class Question {
    static readonly OPTION_COUNT = 4;
    static readonly MAX_POINTS = 4;
    static readonly NO_POINTS = 0;

    readonly id: string;
    readonly options: readonly QuestionOption[];
    readonly correctOptionIds: ReadonlySet<string>;

    constructor(props: QuestionProps) {
        this.id = props.id;
        this.options = props.options;
        this.correctOptionIds = new Set(props.correctOptionIds);
        this.assertFourOptions();
        this.assertUniqueOptionIds();
        this.assertSomeCorrectOption();
        this.assertKnownIds([...this.correctOptionIds]);
    }

    get isMultipleAnswer(): boolean {
        return this.correctOptionIds.size > 1;
    }

    score(selectedOptionIds: readonly string[]): number {
        const selected = [...new Set(selectedOptionIds)];
        this.assertKnownIds(selected);
        const correctPicks = selected.filter((id) => this.correctOptionIds.has(id)).length;
        const wrongPicks = selected.length - correctPicks;
        const netPicks = Math.max(Question.NO_POINTS, correctPicks - wrongPicks);
        return (Question.MAX_POINTS * netPicks) / this.correctOptionIds.size;
    }

    private assertFourOptions(): void {
        if (this.options.length !== Question.OPTION_COUNT) {
            throw new DomainError(`A question needs exactly ${Question.OPTION_COUNT} options`);
        }
    }

    private assertUniqueOptionIds(): void {
        if (this.optionIds().size !== this.options.length) {
            throw new DomainError("Option ids must be unique");
        }
    }

    private optionIds(): ReadonlySet<string> {
        return new Set(this.options.map((option) => option.id));
    }

    private assertSomeCorrectOption(): void {
        if (this.correctOptionIds.size === 0) {
            throw new DomainError("A question needs at least one correct option");
        }
    }

    private assertKnownIds(ids: readonly string[]): void {
        const optionIds = this.optionIds();
        const unknownId = ids.find((id) => !optionIds.has(id));
        if (unknownId !== undefined) {
            throw new DomainError(`Unknown option id: ${unknownId}`);
        }
    }
}
