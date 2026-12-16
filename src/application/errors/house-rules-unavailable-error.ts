export class HouseRulesUnavailableError extends Error {
    override readonly name = "HouseRulesUnavailableError";
    readonly url: string;

    constructor(message: string, url: string, options?: ErrorOptions) {
        super(`House rules unavailable (${message}): ${url}`, options);
        this.url = url;
    }
}
