import type { Quiz } from "../../domain/quiz.ts";

export interface QuizRepository {
    findLatest(buildingId: string): Promise<Quiz | undefined>;
    save(quiz: Quiz): Promise<void>;
}
