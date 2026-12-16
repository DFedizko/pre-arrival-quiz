export class HouseRulesUnavailableError extends Error {
    override readonly name = "HouseRulesUnavailableError";

    constructor(
        message: string,
        readonly url: string,
        options?: ErrorOptions,
    ) {
        super(`House rules unavailable (${message}): ${url}`, options);
    }
}
