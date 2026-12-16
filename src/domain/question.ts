import { DomainError } from "./errors/domain-error.ts";
import { type QuestionRisk, RISKS_LOW_TO_HIGH } from "./question-risk.ts";

export type QuestionOption = {
    readonly id: string;
    readonly text: string;
};

export type QuestionProps = {
    readonly id: string;
    readonly text: string;
    readonly sourceQuote: string;
    readonly options: readonly QuestionOption[];
    readonly correctOptionIds: readonly string[];
    readonly risk: QuestionRisk;
};

export class Question {
    static readonly OPTION_COUNT = 4;
    static readonly MAX_POINTS = 4;
    static readonly NO_POINTS = 0;

    readonly id: string;
    readonly text: string;
    readonly sourceQuote: string;
    readonly options: readonly QuestionOption[];
    readonly correctOptionIds: ReadonlySet<string>;
    readonly risk: QuestionRisk;

    constructor(props: QuestionProps) {
        this.id = props.id;
        this.text = props.text;
        this.sourceQuote = props.sourceQuote;
        this.options = Object.freeze(props.options.map((option) => Object.freeze({ ...option })));
        this.correctOptionIds = new Set(props.correctOptionIds);
        this.risk = props.risk;
        this.assertNotBlank(this.text, "text");
        this.assertNotBlank(this.sourceQuote, "source quote");
        this.assertFourOptions();
        this.assertUniqueOptionIds();
        this.assertSomeCorrectOption();
        this.assertKnownIds([...this.correctOptionIds]);
        this.assertKnownRisk();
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

    private assertNotBlank(value: string, field: string): void {
        if (value.trim().length === 0) {
            throw new DomainError(`A question ${field} must not be empty`);
        }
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

    private assertKnownRisk(): void {
        if (!RISKS_LOW_TO_HIGH.includes(this.risk)) {
            throw new DomainError(`Unknown question risk: ${this.risk}`);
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
