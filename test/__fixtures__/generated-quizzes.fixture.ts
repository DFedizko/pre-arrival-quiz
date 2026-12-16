import type { QuestionRisk } from "../../src/domain/question-risk.ts";

type GeneratedQuestionInput = {
    readonly text: string;
    readonly sourceQuote: string;
    readonly correctOptionIds?: readonly string[];
    readonly risk?: QuestionRisk;
};

export const generatedQuestion = ({
    text,
    sourceQuote,
    correctOptionIds = ["A"],
    risk = "low",
}: GeneratedQuestionInput) => ({
    text,
    options: [
        { id: "A", text: "First option" },
        { id: "B", text: "Second option" },
        { id: "C", text: "Third option" },
        { id: "D", text: "Fourth option" },
    ],
    correctOptionIds: [...correctOptionIds],
    sourceQuote,
    risk,
});

export const HARBOR_LOFTS_QUESTIONS = [
    generatedQuestion({ text: "When does check-in open?", sourceQuote: "Check-in opens at **4:00 PM**." }),
    generatedQuestion({ text: "When are quiet hours?", sourceQuote: "Quiet hours are 10:00 PM to 8:00 AM every day." }),
    generatedQuestion({
        text: "What is true about the garage?",
        sourceQuote: "A spot must be booked in advance and costs $18 per night",
        correctOptionIds: ["A", "C"],
    }),
    generatedQuestion({
        text: "What happens with the deposit?",
        sourceQuote: "A $250 security deposit is held on your card at check-in",
    }),
    generatedQuestion({
        text: "Where can you smoke?",
        sourceQuote: "Smoking and vaping are not allowed anywhere in the building, including balconies.",
    }),
    generatedQuestion({
        text: "Where do glass and cardboard go?",
        sourceQuote: "Glass and cardboard go to the blue bins on level B1, never in the chute.",
        correctOptionIds: ["B", "D"],
    }),
];

export const PINE_COURT_QUESTIONS = [
    generatedQuestion({ text: "When does check-in start?", sourceQuote: "Check-in is from **3:00 PM**." }),
    generatedQuestion({ text: "When are quiet hours?", sourceQuote: "Quiet hours are 9:00 PM to 7:00 AM." }),
    generatedQuestion({
        text: "How much parking is included?",
        sourceQuote: "Each unit includes one free parking space",
    }),
    generatedQuestion({ text: "Is there a deposit?", sourceQuote: "We do not hold a deposit." }),
    generatedQuestion({
        text: "Which pets are welcome?",
        sourceQuote: "Dogs up to 15 kg are welcome for a $30 per stay fee",
        correctOptionIds: ["A", "B"],
    }),
    generatedQuestion({
        text: "How is waste sorted?",
        sourceQuote: "Three bins are under the sink: general, organic, recyclables.",
    }),
];

export const DEPOSIT_TRAP_QUESTION = generatedQuestion({
    text: "How much is the security deposit?",
    sourceQuote: "Pine Court requires a $250 security deposit",
});
