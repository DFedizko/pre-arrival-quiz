import fastifyStatic from "@fastify/static";
import type { FastifyPluginAsync } from "fastify";

export const WEB_FOLDER = new URL("../../../../web/", import.meta.url);

const PAGES = { "/desk": "desk.html", "/admin": "admin.html" } as const;

export const pageRoutes: FastifyPluginAsync = async (app) => {
    await app.register(fastifyStatic, { root: WEB_FOLDER });
    Object.entries(PAGES).forEach(([path, file]) => {
        app.get(path, async (_request, reply) => reply.sendFile(file));
    });
};
