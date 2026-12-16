import type { Attempt } from "../../domain/attempt.ts";
import type { QuizReference } from "../../domain/quiz.ts";

export interface AttemptRepository {
    find(attemptId: string): Promise<Attempt | undefined>;
    findByGuest(quiz: QuizReference, guestReference: string): Promise<readonly Attempt[]>;
    save(attempt: Attempt): Promise<void>;
}
