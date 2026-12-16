import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HouseRulesSourceHttpAdapter } from "../../../../src/adapters/house-rules/house-rules-source-http-adapter.ts";
import { HouseRulesUnavailableError } from "../../../../src/application/errors/house-rules-unavailable-error.ts";
import { FIXTURE_FILES, hashFixture, readFixture } from "../../../__fixtures__/house-rules-files.fixture.ts";

const TEST_TIMEOUT_MS = 100;

const send = (status: number, body: string | Buffer) => (response: ServerResponse) => {
    response.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
    response.end(body);
};

const ROUTES: Record<string, (response: ServerResponse) => void> = {
    "/missing.md": send(404, "Not found"),
    "/oversize.md": send(200, "a".repeat(HouseRulesSourceHttpAdapter.MAX_CONTENT_LENGTH + 1)),
    "/empty.md": send(200, ""),
    "/slow.md": () => undefined,
};

const serveFixture = async (path: string, response: ServerResponse) => {
    const file = FIXTURE_FILES.find((name) => `/${name}` === path);
    if (!file) return send(404, "Not found")(response);
    return send(200, await readFixture(file))(response);
};

const listen = async (server: Server) => {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const close = (server: Server) => new Promise((resolve) => server.close(resolve));

describe("HouseRulesSourceHttpAdapter", () => {
    const source = new HouseRulesSourceHttpAdapter(TEST_TIMEOUT_MS);
    const server = createServer((request, response) => {
        const path = request.url ?? "/";
        const handler = ROUTES[path];
        return handler ? handler(response) : void serveFixture(path, response);
    });
    let baseUrl: string;

    beforeAll(async () => {
        baseUrl = await listen(server);
    });

    afterAll(async () => {
        server.closeAllConnections();
        await close(server);
    });

    it.each(FIXTURE_FILES)("fetches %s with the hash of the fixture file", async (file) => {
        const url = `${baseUrl}/${file}`;

        const rules = await source.fetch(url);

        expect(rules.sourceUrl).toBe(url);
        expect(rules.contentHash).toBe(await hashFixture(file));
    });

    it.each([
        ["a 404", "/missing.md", "HTTP 404"],
        ["a timeout", "/slow.md", "unreachable or timed out"],
        ["a body that is too large", "/oversize.md", "content too large"],
        ["an empty body", "/empty.md", "empty content"],
    ])("rejects %s", async (_case, path, message) => {
        const fetching = source.fetch(`${baseUrl}${path}`);

        await expect(fetching).rejects.toThrow(HouseRulesUnavailableError);
        await expect(fetching).rejects.toThrow(message);
    });

    it("rejects an unreachable host", async () => {
        const unreachable = createServer();
        const url = await listen(unreachable);
        await close(unreachable);

        await expect(source.fetch(`${url}/rules.md`)).rejects.toThrow(HouseRulesUnavailableError);
    });
});
