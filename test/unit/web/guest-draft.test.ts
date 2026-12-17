import { describe, expect, it } from "vitest";
import { clearDraft, loadDraft, saveDraft } from "../../../web/js/guest-draft.js";

const createStorage = (entries: Record<string, string> = {}) => {
    const items = new Map(Object.entries(entries));
    return {
        items,
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => {
            items.set(key, value);
        },
        removeItem: (key: string) => {
            items.delete(key);
        },
    };
};

const createFullStorage = () => ({
    getItem: () => {
        throw new Error("denied");
    },
    setItem: () => {
        throw new Error("quota");
    },
    removeItem: () => {
        throw new Error("denied");
    },
});

const option = (id: string) => ({ id, text: `Option ${id}` });
const OPTIONS = ["A", "B", "C", "D"].map(option);
const QUESTIONS = [
    { id: "q1", multipleAnswer: false, options: OPTIONS },
    { id: "q2", multipleAnswer: true, options: OPTIONS },
];

describe("saveDraft", () => {
    it("stores the answered questions of an attempt under its own key", () => {
        const storage = createStorage();

        saveDraft(storage, "attempt-1", [
            { questionId: "q1", optionIds: ["B"] },
            { questionId: "q2", optionIds: ["A", "C"] },
        ]);

        expect(JSON.parse(storage.items.get("quiz-draft:attempt-1") ?? "")).toEqual({ q1: ["B"], q2: ["A", "C"] });
    });

    it("leaves out questions with nothing selected", () => {
        const storage = createStorage();

        saveDraft(storage, "attempt-1", [
            { questionId: "q1", optionIds: [] },
            { questionId: "q2", optionIds: ["D"] },
        ]);

        expect(JSON.parse(storage.items.get("quiz-draft:attempt-1") ?? "")).toEqual({ q2: ["D"] });
    });

    it("removes the draft once nothing is selected", () => {
        const storage = createStorage({ "quiz-draft:attempt-1": '{"q1":["A"]}' });

        saveDraft(storage, "attempt-1", [{ questionId: "q1", optionIds: [] }]);

        expect(storage.items.has("quiz-draft:attempt-1")).toBe(false);
    });

    it("never throws when the storage refuses to write", () => {
        expect(() =>
            saveDraft(createFullStorage(), "attempt-1", [{ questionId: "q1", optionIds: ["A"] }]),
        ).not.toThrow();
    });
});

describe("loadDraft", () => {
    it("returns the saved selections of the attempt", () => {
        const storage = createStorage({ "quiz-draft:attempt-1": '{"q1":["B"],"q2":["A","C"]}' });

        expect(loadDraft(storage, "attempt-1", QUESTIONS)).toEqual([
            { questionId: "q1", optionIds: ["B"] },
            { questionId: "q2", optionIds: ["A", "C"] },
        ]);
    });

    it("never reads the draft of another attempt", () => {
        const storage = createStorage({ "quiz-draft:attempt-1": '{"q1":["B"]}' });

        expect(loadDraft(storage, "attempt-2", QUESTIONS)).toEqual([]);
    });

    it("drops questions and options the attempt does not have", () => {
        const storage = createStorage({ "quiz-draft:attempt-1": '{"q1":["Z","B"],"q9":["A"],"q2":["E"]}' });

        expect(loadDraft(storage, "attempt-1", QUESTIONS)).toEqual([{ questionId: "q1", optionIds: ["B"] }]);
    });

    it("keeps a single option for a single-answer question", () => {
        const storage = createStorage({ "quiz-draft:attempt-1": '{"q1":["A","B"]}' });

        expect(loadDraft(storage, "attempt-1", QUESTIONS)).toEqual([{ questionId: "q1", optionIds: ["A"] }]);
    });

    it.each([
        ["unparsable JSON", "{not json"],
        ["an array", '["A"]'],
        ["null", "null"],
        ["a number", "42"],
        ["non-array selections", '{"q1":"A","q2":{"A":true}}'],
        ["non-string option ids", '{"q2":[1,null,{"id":"A"}]}'],
    ])("ignores a draft holding %s", (_, raw) => {
        const storage = createStorage({ "quiz-draft:attempt-1": raw });

        expect(loadDraft(storage, "attempt-1", QUESTIONS)).toEqual([]);
    });

    it("returns nothing when the storage cannot be read", () => {
        expect(loadDraft(createFullStorage(), "attempt-1", QUESTIONS)).toEqual([]);
    });
});

describe("clearDraft", () => {
    it("removes only the draft of that attempt", () => {
        const storage = createStorage({ "quiz-draft:attempt-1": "{}", "quiz-draft:attempt-2": "{}" });

        clearDraft(storage, "attempt-1");

        expect([...storage.items.keys()]).toEqual(["quiz-draft:attempt-2"]);
    });

    it("never throws when the storage refuses", () => {
        expect(() => clearDraft(createFullStorage(), "attempt-1")).not.toThrow();
    });
});
