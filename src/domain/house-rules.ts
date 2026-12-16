import { createHash } from "node:crypto";
import { DomainError } from "./domain-error.ts";

export type HouseRulesProps = {
    readonly content: string;
    readonly sourceUrl: string;
};

export class HouseRules {
    static readonly HASH_ALGORITHM = "sha256";
    static readonly HASH_ENCODING = "hex";

    readonly content: string;
    readonly sourceUrl: string;
    readonly contentHash: string;

    constructor(props: HouseRulesProps) {
        this.content = props.content;
        this.sourceUrl = props.sourceUrl;
        this.assertNotBlank();
        this.contentHash = this.hashContent();
    }

    private assertNotBlank(): void {
        if (this.content.trim().length === 0) {
            throw new DomainError("House rules content must not be empty");
        }
    }

    private hashContent(): string {
        return createHash(HouseRules.HASH_ALGORITHM).update(this.content).digest(HouseRules.HASH_ENCODING);
    }
}
