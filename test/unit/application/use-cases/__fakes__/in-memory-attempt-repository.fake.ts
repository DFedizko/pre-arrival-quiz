import type { AttemptRepository } from "../../../../../src/application/ports/attempt-repository.ts";
import type { Attempt } from "../../../../../src/domain/attempt.ts";
import type { QuizReference } from "../../../../../src/domain/quiz.ts";

export class InMemoryAttemptRepository implements AttemptRepository {
    readonly saved: Attempt[] = [];

    async find(attemptId: string): Promise<Attempt | undefined> {
        return this.saved.find(({ id }) => id === attemptId);
    }

    async findByGuest({ buildingId, version }: QuizReference, guestReference: string): Promise<readonly Attempt[]> {
        return this.saved.filter(
            ({ quiz, guestReference: guest }) =>
                quiz.buildingId === buildingId && quiz.version === version && guest === guestReference,
        );
    }

    async save(attempt: Attempt): Promise<void> {
        const index = this.saved.findIndex(({ id }) => id === attempt.id);
        this.saved.splice(index === -1 ? this.saved.length : index, 1, attempt);
    }
}
