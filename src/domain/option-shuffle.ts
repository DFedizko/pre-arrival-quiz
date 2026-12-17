import { Question, type QuestionOption } from "./question.ts";

export class OptionShuffle {
    static readonly OPTION_IDS = ["A", "B", "C", "D"] as const;
    static readonly FNV_OFFSET_BASIS = 0x811c9dc5;
    static readonly FNV_PRIME = 0x01000193;
    static readonly STEP_SEPARATOR = "#";

    static shuffle(question: Question, seed: string): Question {
        const shuffled = OptionShuffle.permute(question.options, `${seed}${question.text}`);
        const relabeled = shuffled.map((option, position) => ({
            id: OptionShuffle.labelAt(position),
            text: option.text,
        }));
        return new Question({
            id: question.id,
            text: question.text,
            sourceQuote: question.sourceQuote,
            options: relabeled,
            correctOptionIds: OptionShuffle.correctIdsOf(question, shuffled),
            risk: question.risk,
        });
    }

    private static permute(options: readonly QuestionOption[], seed: string): readonly QuestionOption[] {
        const lastIndexes = options
            .map((_, index) => index)
            .toReversed()
            .slice(0, -1);
        return lastIndexes.reduce(
            (order, index) => OptionShuffle.swap(order, index, OptionShuffle.pickIndex(seed, index)),
            [...options],
        );
    }

    private static pickIndex(seed: string, index: number): number {
        return OptionShuffle.hash(`${seed}${OptionShuffle.STEP_SEPARATOR}${index}`) % (index + 1);
    }

    private static hash(text: string): number {
        return Array.from({ length: text.length }, (_, index) => text.charCodeAt(index)).reduce(
            (hash, code) => Math.imul(hash ^ code, OptionShuffle.FNV_PRIME) >>> 0,
            OptionShuffle.FNV_OFFSET_BASIS,
        );
    }

    private static swap(order: QuestionOption[], first: number, second: number): QuestionOption[] {
        return order.with(first, order[second] as QuestionOption).with(second, order[first] as QuestionOption);
    }

    private static labelAt(position: number): string {
        return OptionShuffle.OPTION_IDS[position] ?? String(position);
    }

    private static correctIdsOf(question: Question, shuffled: readonly QuestionOption[]): readonly string[] {
        return shuffled.flatMap((option, position) =>
            question.correctOptionIds.has(option.id) ? [OptionShuffle.labelAt(position)] : [],
        );
    }
}
