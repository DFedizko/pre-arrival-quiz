export class MissingConfigurationError extends Error {
    override readonly name = "MissingConfigurationError";
    readonly variable: string;

    constructor(variable: string) {
        super(`Missing environment variable ${variable}: set it in .env (see .env.example)`);
        this.variable = variable;
    }
}
