export const UNAVAILABLE_REASONS = {
    invalidUrl: "invalid-url",
    httpStatus: "http-status",
    unsupportedContentType: "unsupported-content-type",
    tooLarge: "too-large",
    emptyContent: "empty-content",
    timeout: "timeout",
    network: "network",
    notFound: "not-found",
} as const;

export type UnavailableReason = (typeof UNAVAILABLE_REASONS)[keyof typeof UNAVAILABLE_REASONS];

export class HouseRulesUnavailableError extends Error {
    override readonly name = "HouseRulesUnavailableError";
    readonly reason: UnavailableReason;
    readonly url: string;

    constructor(reason: UnavailableReason, url: string, options?: ErrorOptions) {
        super(`House rules unavailable (${reason}): ${url}`, options);
        this.reason = reason;
        this.url = url;
    }
}
