import type { FocusRule } from "../../src/application/ports/quiz-generator.ts";

export const QUIET_HOURS_FOCUS: FocusRule = {
    text: "When are quiet hours?",
    sourceQuote: "Quiet hours are 9:00 PM to 7:00 AM.",
    missedPercentage: 60,
    mostPickedWrongOption: "10:00 PM to 8:00 AM",
};

export const DEPOSIT_FOCUS: FocusRule = {
    text: "Is there a deposit?",
    sourceQuote: "We do not hold a deposit.",
    missedPercentage: 40,
    mostPickedWrongOption: null,
};
