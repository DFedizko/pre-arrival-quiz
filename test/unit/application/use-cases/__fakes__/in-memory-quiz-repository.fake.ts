import type { QuizRepository } from "../../../../../src/application/ports/quiz-repository.ts";
import type { Quiz, QuizReference } from "../../../../../src/domain/quiz.ts";

export class InMemoryQuizRepository implements QuizRepository {
    readonly saved: Quiz[] = [];

    async findLatest(buildingId: string): Promise<Quiz | undefined> {
        return this.saved
            .filter((quiz) => quiz.buildingId === buildingId)
            .toSorted((first, second) => second.version - first.version)[0];
    }

    async find({ buildingId, version }: QuizReference): Promise<Quiz | undefined> {
        return this.saved.find((quiz) => quiz.buildingId === buildingId && quiz.version === version);
    }

    async save(quiz: Quiz): Promise<void> {
        this.saved.push(quiz);
    }
}
