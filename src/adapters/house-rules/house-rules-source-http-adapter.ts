import type { HouseRulesSource } from "../../application/ports/house-rules-source.ts";
import { HouseRulesUnavailableError } from "../../application/errors/house-rules-unavailable-error.ts";
import { DomainError } from "../../domain/errors/domain-error.ts";
import { HouseRules } from "../../domain/house-rules.ts";

export class HouseRulesSourceHttpAdapter implements HouseRulesSource {
    static readonly TIMEOUT_MS = 5_000;
    static readonly MAX_CONTENT_LENGTH = 262_144;

    private readonly timeoutMs: number;

    constructor(timeoutMs = HouseRulesSourceHttpAdapter.TIMEOUT_MS) {
        this.timeoutMs = timeoutMs;
    }

    async fetch(url: string): Promise<HouseRules> {
        const content = await this.download(url);
        this.assertSize(content, url);
        return this.toHouseRules(content, url);
    }

    private async download(url: string): Promise<string> {
        try {
            const response = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
            if (!response.ok) throw new HouseRulesUnavailableError(`HTTP ${response.status}`, url);
            return await response.text();
        } catch (cause) {
            if (cause instanceof HouseRulesUnavailableError) throw cause;
            throw new HouseRulesUnavailableError("unreachable or timed out", url, { cause });
        }
    }

    private assertSize(content: string, url: string): void {
        if (content.length > HouseRulesSourceHttpAdapter.MAX_CONTENT_LENGTH) {
            throw new HouseRulesUnavailableError("content too large", url);
        }
    }

    private toHouseRules(content: string, url: string): HouseRules {
        try {
            return new HouseRules({ content, sourceUrl: url });
        } catch (cause) {
            if (!(cause instanceof DomainError)) throw cause;
            throw new HouseRulesUnavailableError("empty content", url, { cause });
        }
    }
}
