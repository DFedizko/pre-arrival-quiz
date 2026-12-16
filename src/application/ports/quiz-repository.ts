import type { Quiz, QuizReference } from "../../domain/quiz.ts";

export interface QuizRepository {
    findLatest(buildingId: string): Promise<Quiz | undefined>;
    find(reference: QuizReference): Promise<Quiz | undefined>;
    save(quiz: Quiz): Promise<void>;
}
