import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HttpHouseRulesSource } from "../../../../src/adapters/house-rules/http-house-rules-source.ts";
import {
    HouseRulesUnavailableError,
    type UnavailableReason,
} from "../../../../src/application/ports/house-rules-unavailable-error.ts";
import { FIXTURE_FILES, hashFixture, readFixture } from "../../../support/house-rules-fixtures.ts";

const TEST_TIMEOUT_MS = 100;
const PLAIN_TEXT = "text/plain; charset=utf-8";

type Handler = (response: ServerResponse) => void | Promise<void>;

const send = (status: number, contentType: string, body: string | Buffer) => (response: ServerResponse) => {
    response.writeHead(status, { "content-type": contentType });
    response.end(body);
};

const neverAnswer = () => undefined;

const stallBody = (response: ServerResponse) => {
    response.writeHead(200, { "content-type": PLAIN_TEXT });
    response.write("# Rules start\n");
};

const ROUTES: Record<string, Handler> = {
    "/missing.md": send(404, PLAIN_TEXT, "Not found"),
    "/error-page": send(200, "text/html; charset=utf-8", "<html><body>Oops</body></html>"),
    "/markdown.md": send(200, "text/markdown", "# Markdown rules\n\nNo smoking.\n"),
    "/no-type.md": (response) => {
        response.writeHead(200);
        response.end("# Rules\n");
    },
    "/oversize.md": send(200, PLAIN_TEXT, "a".repeat(HttpHouseRulesSource.MAX_CONTENT_BYTES + 1)),
    "/empty.md": send(200, PLAIN_TEXT, ""),
    "/blank.md": send(200, PLAIN_TEXT, "  \n\t\n"),
    "/slow.md": neverAnswer,
    "/slow-body.md": stallBody,
};

const serveFixture = async (path: string, response: ServerResponse) => {
    const file = FIXTURE_FILES.find((name) => `/${name}` === path);
    if (!file) return send(404, PLAIN_TEXT, "Not found")(response);
    return send(200, PLAIN_TEXT, await readFixture(file))(response);
};

const route = (request: IncomingMessage, response: ServerResponse) => {
    const path = request.url ?? "/";
    const handler = ROUTES[path];
    return handler ? handler(response) : serveFixture(path, response);
};

const expectReason = async (promise: Promise<unknown>, reason: UnavailableReason) => {
    const error = await promise.then(
        () => undefined,
        (rejection: unknown) => rejection,
    );
    expect(error).toBeInstanceOf(HouseRulesUnavailableError);
    expect((error as HouseRulesUnavailableError).reason).toBe(reason);
};

describe("HttpHouseRulesSource", () => {
    let server: Server;
    let baseUrl: string;
    const source = new HttpHouseRulesSource({ timeoutMs: TEST_TIMEOUT_MS });

    beforeAll(async () => {
        server = createServer((request, response) => void route(request, response));
        await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
        baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });

    afterAll(async () => {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
    });

    it.each(FIXTURE_FILES)("fetches %s with the hash of the fixture file", async (file) => {
        const url = `${baseUrl}/${file}`;

        const rules = await source.fetch(url);

        expect(rules.content).toBe((await readFixture(file)).toString("utf8"));
        expect(rules.sourceUrl).toBe(url);
        expect(rules.contentHash).toBe(await hashFixture(file));
    });

    it("accepts text/markdown", async () => {
        const rules = await source.fetch(`${baseUrl}/markdown.md`);

        expect(rules.content).toBe("# Markdown rules\n\nNo smoking.\n");
    });

    it("rejects a non-2xx status", async () => {
        await expectReason(source.fetch(`${baseUrl}/missing.md`), "http-status");
    });

    it("rejects an HTML page", async () => {
        await expectReason(source.fetch(`${baseUrl}/error-page`), "unsupported-content-type");
    });

    it("rejects a response without a content type", async () => {
        await expectReason(source.fetch(`${baseUrl}/no-type.md`), "unsupported-content-type");
    });

    it("rejects a body larger than the maximum", async () => {
        await expectReason(source.fetch(`${baseUrl}/oversize.md`), "too-large");
    });

    it.each(["/empty.md", "/blank.md"])("rejects the empty body of %s", async (path) => {
        await expectReason(source.fetch(`${baseUrl}${path}`), "empty-content");
    });

    it("times out when the server does not answer", async () => {
        await expectReason(source.fetch(`${baseUrl}/slow.md`), "timeout");
    });

    it("times out when the body stalls", async () => {
        await expectReason(source.fetch(`${baseUrl}/slow-body.md`), "timeout");
    });

    it.each(["file:///etc/passwd", "ftp://example.test/rules.md", "not a url", ""])(
        "rejects the URL %j",
        async (url) => {
            await expectReason(source.fetch(url), "invalid-url");
        },
    );

    it("rejects an unreachable server", async () => {
        const closed = createServer();
        await new Promise<void>((resolve) => closed.listen(0, "127.0.0.1", resolve));
        const port = (closed.address() as AddressInfo).port;
        await new Promise((resolve) => closed.close(resolve));

        await expectReason(source.fetch(`http://127.0.0.1:${port}/rules.md`), "network");
    });

    it("defaults to a 5 second timeout and a 256 KB body", () => {
        expect(HttpHouseRulesSource.FETCH_TIMEOUT_MS).toBe(5_000);
        expect(HttpHouseRulesSource.MAX_CONTENT_BYTES).toBe(256 * 1024);
    });
});
