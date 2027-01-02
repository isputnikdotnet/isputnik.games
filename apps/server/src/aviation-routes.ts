// Aviation Dynasty's API, under /games/api/aviation (docs/aviation-plan.md › On
// the server). Every route is a member's, for their own airline; the family's
// comparison and the library of lists are what they share. The work is in aviation.ts; this file
// checks shapes, and the engine checks what may be done.
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Db } from "./db.js";
import * as aviation from "./aviation.js";
import { STYLES, ZONES } from "@isputnik/games-engine/aviation/airline/brand";
import { CAMPAIGNS } from "@isputnik/games-engine/aviation/airline/adverts";
import { OWNER_EXTRAS, SCHOOLS, SCHOOL_PARTS } from "@isputnik/games-engine/aviation/airline/staff";
import { isStart } from "@isputnik/games-engine/aviation/airline/years";
import { FLIGHTS, MOST_ASKED } from "@isputnik/games-engine/aviation/airline/service";

type Guard = (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;

const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const word = z.string().min(1).max(130);
const colour = z.string().regex(/^#[0-9a-f]{6}$/i);
const params = (request: FastifyRequest) => z.object({ id }).parse(request.params);

const look = {
  name: z.string().trim().min(1).max(24),
  paint: z.object({ base: colour, accent: colour, tail: colour, belly: colour })
};
const airlineSchema = z.object({
  choice: z.object({ country: id, city: id, backer: z.enum(["own", "investors", "fund", "state"]), extras: z.array(word).max(10), year: z.number().refine(isStart).optional() }),
  ...look
});

/** A design is made sound by the engine, which takes only what it knows. */
const design = z.custom<never>((value) => typeof value === "object" && value !== null);
const count = z.number().int();
const asked = z.number().min(0).max(MOST_ASKED).nullable();
const menu = z.object({ snack: asked, meal: asked, drinks: asked, alcohol: asked, films: asked, wifi: asked, gifts: asked });
/** What to call a cabin that has no name yet; the engine shortens it. */
const title = z.string().max(80).optional();
const decisionSchema = z.discriminatedUnion("do", [
  z.object({ do: z.enum(["buy", "rent"]), model: word, count: count.optional(), name: title }),
  z.object({ do: z.literal("used"), key: z.string().regex(/^\d{1,5}\.\d$/) }),
  z.object({ do: z.literal("refit"), model: word, cabin: word.nullable(), count, name: title }),
  z.object({ do: z.literal("saveCabin"), name: z.string().trim().min(1).max(24), code: word }),
  z.object({ do: z.literal("fillIdle"), model: word }),
  z.object({ do: z.literal("seatLook"), of: z.array(z.enum(["first", "business", "plus", "economy"])).min(1).max(4), look: z.object({ own: z.boolean(), fabric: z.string().regex(/^#[0-9a-f]{6}$/), accent: z.string().regex(/^#[0-9a-f]{6}$/), shell: z.enum(["light", "white", "sand", "dark"]), logo: z.boolean() }) }),
  z.object({ do: z.literal("dropCabin"), name: z.string().min(1).max(24) }),
  z.object({ do: z.literal("part"), model: word, how: z.enum(["sell", "return"]) }),
  z.object({ do: z.literal("order"), model: word, count, name: title }),
  z.object({ do: z.literal("develop"), design, part: count }),
  z.object({ do: z.literal("giveUp") }),
  z.object({ do: z.literal("grow") }),
  z.object({ do: z.literal("ask"), model: word, asks: z.enum(["low", "usual", "high"]) }),
  z.object({ do: z.literal("flyOwn"), model: word }),
  z.object({ do: z.literal("pause"), on: z.boolean() }),
  z.object({ do: z.literal("terminal"), city: id, small: z.boolean().optional(), add: z.enum(["shops", "large"]).optional() }),
  z.object({ do: z.literal("manager"), on: z.boolean() }),
  z.object({ do: z.literal("shares"), rule: z.enum(["ask", "yes", "no"]) }),
  z.object({ do: z.literal("buyOut"), model: word, count }),
  z.object({ do: z.literal("keepRoute"), to: id, from: id.optional(), mine: z.boolean() }),
  z.object({ do: z.literal("takeOver"), rival: z.string().min(1).max(60), own: z.boolean().optional() }),
  z.object({ do: z.literal("bought"), name: z.string().min(1).max(60), then: z.enum(["join", "sell"]) }),
  z.object({ do: z.literal("plan"), to: id, model: word, flights: count, price: z.number(), from: id.optional() }),
  z.object({ do: z.literal("drop"), to: id, from: id.optional() }),
  z.object({ do: z.literal("base"), city: id }),
  z.object({ do: z.literal("leaveBase"), city: word.optional() }),
  z.object({ do: z.literal("style"), kind: z.enum(STYLES), level: count.min(0).max(2) }),
  z.object({ do: z.literal("lounge"), city: id, open: z.boolean(), premium: z.boolean().optional() }),
  z.object({ do: z.literal("campaign"), where: z.enum(["home", ...ZONES]), kind: z.enum(CAMPAIGNS) }),
  z.object({ do: z.literal("partner"), zone: z.enum(ZONES), join: z.boolean(), close: z.boolean().optional() }),
  z.object({ do: z.literal("school"), kind: z.enum(SCHOOLS), open: z.boolean() }),
  z.object({ do: z.literal("schoolAdd"), kind: z.enum(SCHOOLS), add: z.enum(SCHOOL_PARTS) }),
  z.object({ do: z.literal("ownersExtra"), extra: z.enum(OWNER_EXTRAS), on: z.boolean() }),
  z.object({ do: z.literal("owners"), level: z.union([z.literal(0), z.literal(1), z.literal(2)]) }),
  z.object({ do: z.literal("savePlan"), name: z.string().trim().min(1).max(24), menus: z.object({ economy: menu, business: menu, first: menu }), was: z.string().min(1).max(24).optional(), use: z.array(z.enum(FLIGHTS)).max(FLIGHTS.length).optional() }),
  z.object({ do: z.literal("startGroups"), names: z.tuple([z.string().trim().min(1).max(24), z.string().trim().min(1).max(24)]) }),
  z.object({ do: z.literal("dropPlan"), name: z.string().min(1).max(24) }),
  z.object({ do: z.literal("usePlan"), flight: z.enum(FLIGHTS), name: z.string().min(1).max(24).nullable() }),
  z.object({ do: z.literal("routePlan"), to: id, from: id.optional(), name: z.string().min(1).max(24).nullable().optional() }),
  z.object({ do: z.literal("factory"), investors: z.boolean(), name: z.string().trim().min(1).max(20) }),
  z.object({ do: z.literal("sign"), place: id }),
  z.object({ do: z.literal("pass"), months: count, through: z.boolean().optional() }),
  z.object({ do: z.literal("answer"), yes: z.boolean(), pick: z.number().int().min(0).max(2).optional() }),
  z.object({ do: z.literal("borrow"), sum: z.number().int() }),
  z.object({ do: z.literal("repay"), sum: z.number() })
]);
const playSchema = z.object({ revision: z.number().int().min(0), decisions: z.array(decisionSchema).min(1).max(200) });

const LIST = z.string().max(1_000_000).nullable();
const listsSchema = z.object({ aircraft: LIST, airlines: LIST, engines: LIST.optional() });

const libraryItem = z.object({ kind: z.enum(["aircraft", "airlines", "engines"]), name: z.string().trim().min(1).max(60), list: z.string().min(1).max(1_000_000) });

const PLAY_BODY = 512 * 1024;
const LISTS_BODY = 5 * 1024 * 1024;

export function registerAviation(app: FastifyInstance, db: Db, api: string, requireMember: Guard): void {
  const base = `${api}/aviation`;
  const guard = { preHandler: requireMember };
  const owner = (request: FastifyRequest): string => request.identity!.id;

  app.get(base, guard, async (request) => aviation.overview(db, owner(request)));
  app.get(`${base}/family`, guard, async () => aviation.family(db));

  app.post(`${base}/airline`, guard, async (request, reply) => reply.code(201).send(aviation.found(db, owner(request), airlineSchema.parse(request.body ?? {}))));
  app.post(`${base}/airline/:id/decisions`, { ...guard, bodyLimit: PLAY_BODY }, async (request) => {
    const { revision, decisions } = playSchema.parse(request.body ?? {});
    const sound = decisions.map((decision) => {
      if (decision.do !== "develop") return decision;
      const drawn = aviation.designFrom(decision.design);
      return { ...decision, design: drawn };
    });
    return aviation.play(db, owner(request), params(request).id, revision, sound);
  });
  app.put(`${base}/open`, guard, async (request) => aviation.openAirline(db, owner(request), z.object({ id: id.nullable() }).parse(request.body ?? {}).id));
  app.put(`${base}/airline/:id/look`, guard, async (request) => aviation.repaint(db, owner(request), params(request).id, z.object(look).parse(request.body ?? {})));
  app.post(`${base}/airline/:id/restart`, guard, async (request) => aviation.restart(db, owner(request), params(request).id));
  app.delete(`${base}/airline/:id`, guard, async (request) => aviation.end(db, owner(request), params(request).id));

  app.put(`${base}/lists`, { ...guard, bodyLimit: LISTS_BODY }, async (request) => aviation.setLists(db, owner(request), listsSchema.parse(request.body ?? {})));

  const asker = (request: FastifyRequest): aviation.Asker => ({ id: owner(request), admin: request.identity!.role === "admin" });
  app.get(`${base}/library`, guard, async (request) => aviation.library(db, asker(request)));
  app.get(`${base}/library/:id`, guard, async (request) => aviation.readList(db, params(request).id));
  app.post(`${base}/library`, { ...guard, bodyLimit: LISTS_BODY }, async (request, reply) => reply.code(201).send(aviation.addList(db, owner(request), libraryItem.parse(request.body ?? {}))));
  app.delete(`${base}/library/:id`, guard, async (request) => aviation.deleteList(db, asker(request), params(request).id));

  app.post(`${base}/designs`, { ...guard, bodyLimit: PLAY_BODY }, async (request) => aviation.saveDesign(db, owner(request), request.body));
  app.delete(`${base}/designs/:id`, guard, async (request) => aviation.deleteDesign(db, owner(request), params(request).id));
  app.post(`${base}/briefs/:id`, { ...guard, bodyLimit: PLAY_BODY }, async (request) => aviation.handIn(db, owner(request), params(request).id, request.body));
}
