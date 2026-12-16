import type { HouseRulesSource } from "../../application/ports/house-rules-source.ts";
import {
    HouseRulesUnavailableError,
    UNAVAILABLE_REASONS,
    type UnavailableReason,
} from "../../application/ports/house-rules-unavailable-error.ts";
import { DomainError } from "../../domain/domain-error.ts";
import { HouseRules } from "../../domain/house-rules.ts";

export type HttpHouseRulesSourceOptions = {
    readonly timeoutMs?: number;
};

type BodyReader = ReadableStreamDefaultReader<Uint8Array>;

export class HttpHouseRulesSource implements HouseRulesSource {
    static readonly FETCH_TIMEOUT_MS = 5_000;
    static readonly MAX_CONTENT_BYTES = 262_144;
    static readonly ALLOWED_PROTOCOLS: readonly string[] = ["http:", "https:"];
    static readonly ALLOWED_MEDIA_TYPES: readonly string[] = ["text/plain", "text/markdown"];
    static readonly TIMEOUT_ERROR_NAME = "TimeoutError";
    static readonly CONTENT_TYPE_HEADER = "content-type";
    static readonly MEDIA_TYPE_SEPARATOR = ";";
    static readonly TEXT_ENCODING = "utf8";

    private readonly timeoutMs: number;

    constructor(options: HttpHouseRulesSourceOptions = {}) {
        this.timeoutMs = options.timeoutMs ?? HttpHouseRulesSource.FETCH_TIMEOUT_MS;
    }

    async fetch(url: string): Promise<HouseRules> {
        try {
            const content = await this.download(this.parseUrl(url));
            return this.toHouseRules(content, url);
        } catch (error) {
            throw this.toUnavailableError(error, url);
        }
    }

    private parseUrl(url: string): URL {
        const parsed = URL.parse(url);
        if (!parsed || !HttpHouseRulesSource.ALLOWED_PROTOCOLS.includes(parsed.protocol)) {
            throw new HouseRulesUnavailableError(UNAVAILABLE_REASONS.invalidUrl, url);
        }
        return parsed;
    }

    private async download(url: URL): Promise<string> {
        const response = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
        await this.assertAcceptable(response, url);
        return this.readBody(response, url);
    }

    private async assertAcceptable(response: Response, url: URL): Promise<void> {
        const reason = this.findRejectReason(response);
        if (reason) {
            await response.body?.cancel();
            throw new HouseRulesUnavailableError(reason, url.href);
        }
    }

    private findRejectReason(response: Response): UnavailableReason | undefined {
        if (!response.ok) return UNAVAILABLE_REASONS.httpStatus;
        if (!this.hasAllowedMediaType(response)) return UNAVAILABLE_REASONS.unsupportedContentType;
        return undefined;
    }

    private hasAllowedMediaType(response: Response): boolean {
        const contentType = response.headers.get(HttpHouseRulesSource.CONTENT_TYPE_HEADER) ?? "";
        const [mediaType = ""] = contentType.split(HttpHouseRulesSource.MEDIA_TYPE_SEPARATOR);
        return HttpHouseRulesSource.ALLOWED_MEDIA_TYPES.includes(mediaType.trim().toLowerCase());
    }

    private async readBody(response: Response, url: URL): Promise<string> {
        if (!response.body) return "";
        const chunks = await this.readCapped(response.body.getReader(), [], 0, url);
        return Buffer.concat(chunks).toString(HttpHouseRulesSource.TEXT_ENCODING);
    }

    private async readCapped(reader: BodyReader, chunks: Uint8Array[], size: number, url: URL): Promise<Uint8Array[]> {
        const { done, value } = await reader.read();
        if (done) return chunks;
        const total = size + value.byteLength;
        if (total > HttpHouseRulesSource.MAX_CONTENT_BYTES) {
            await reader.cancel();
            throw new HouseRulesUnavailableError(UNAVAILABLE_REASONS.tooLarge, url.href);
        }
        return this.readCapped(reader, [...chunks, value], total, url);
    }

    private toHouseRules(content: string, url: string): HouseRules {
        try {
            return new HouseRules({ content, sourceUrl: url });
        } catch (error) {
            if (!(error instanceof DomainError)) throw error;
            throw new HouseRulesUnavailableError(UNAVAILABLE_REASONS.emptyContent, url, { cause: error });
        }
    }

    private toUnavailableError(error: unknown, url: string): HouseRulesUnavailableError {
        if (error instanceof HouseRulesUnavailableError) return error;
        const reason = this.isTimeout(error) ? UNAVAILABLE_REASONS.timeout : UNAVAILABLE_REASONS.network;
        return new HouseRulesUnavailableError(reason, url, { cause: error });
    }

    private isTimeout(error: unknown): boolean {
        return error instanceof Error && error.name === HttpHouseRulesSource.TIMEOUT_ERROR_NAME;
    }
}
