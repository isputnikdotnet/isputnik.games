// Football Dynasty's API, under /games/api/football (docs/football-plan.md ›
// Server). Every route is a member's, for their own worlds: a guest, here for
// one match, has none. The work is in football.ts; this file checks shapes.
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { Football } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import * as football from "./football.js";
import * as shared from "./football-shared.js";
import * as pictures from "./football-pictures.js";
import * as library from "./football-library.js";

type Guard = (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;

const worldId = z.string().regex(/^[A-Za-z0-9_-]{6,32}$/);
const intId = z.coerce.number().int().min(1).max(2 ** 31);

const params = (request: FastifyRequest) => z.object({ id: worldId }).parse(request.params);

const tacticsSchema = z.object({
  formation: z.enum(Football.FORMATIONS as unknown as [Football.Formation, ...Football.Formation[]]),
  mentality: z.union([z.literal(-2), z.literal(-1), z.literal(0), z.literal(1), z.literal(2)]),
  tempo: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  width: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  pressing: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  line: z.union([z.literal(0), z.literal(1), z.literal(2)])
});

const setTacticsSchema = z.object({
  tactics: tacticsSchema,
  lineup: z.object({
    eleven: z.array(z.number().int().min(0)).length(11),
    bench: z.array(z.number().int().min(1)).max(7)
  }).nullable()
});

const dateSchema = { season: z.number().int().min(1), date: z.number().int().min(0).max(Football.SEASON_DATES) };

/** A full roster: 92 clubs of up to 40 players. */
const ROSTER_BODY_LIMIT = 2 * 1024 * 1024;

const playSchema = z.object({ ...dateSchema, watch: z.boolean().default(false) });

const resumeSchema = z.object({
  ...dateSchema,
  changes: z.object({
    tactics: tacticsSchema.omit({ formation: true }).partial().optional(),
    subs: z.array(z.tuple([z.number().int().min(1), z.number().int().min(1)])).max(5).optional()
  }).default({})
});

const playToSchema = z.object({
  ...dateSchema,
  until: z.union([z.literal("season"), z.number().int().min(0).max(Football.SEASON_DATES)])
});

export function registerFootball(app: FastifyInstance, db: Db, api: string, requireMember: Guard): void {
  const base = `${api}/football`;
  const owner = (request: FastifyRequest) => request.identity!.id;

  app.get(`${base}/worlds`, { preHandler: requireMember }, async (request) => ({
    worlds: football.listWorlds(db, owner(request)),
    invitations: shared.invitationsFor(db, owner(request))
  }));

  // A roster (football.ts › createWorld) can run to a few hundred KB.
  app.post(`${base}/worlds`, { preHandler: requireMember, bodyLimit: ROSTER_BODY_LIMIT }, async (request, reply) => {
    const { seed, roster, library: item } = z.object({
      seed: z.number().int().min(0).max(2 ** 31 - 1).optional(),
      roster: z.unknown().optional(),
      library: z.string().min(1).max(40).optional()
    }).parse(request.body ?? {});
    if (item !== undefined) return reply.code(201).send(library.worldFromItem(db, owner(request), item));
    return reply.code(201).send(football.createWorld(db, owner(request), seed, roster));
  });

  // Answers carry JSON, even with nothing to say: the web client reads every answer.
  app.delete(`${base}/worlds/:id`, { preHandler: requireMember }, async (request) => {
    football.deleteWorld(db, owner(request), params(request).id);
    return { ok: true };
  });

  app.get(`${base}/worlds/:id`, { preHandler: requireMember }, async (request) => football.overview(db, owner(request), params(request).id));

  app.get(`${base}/worlds/:id/offers`, { preHandler: requireMember }, async (request) => football.offers(db, owner(request), params(request).id));

  app.post(`${base}/worlds/:id/club`, { preHandler: requireMember }, async (request) => {
    const { club } = z.object({ club: z.number().int().min(1) }).parse(request.body ?? {});
    return football.chooseClub(db, owner(request), params(request).id, club);
  });

  app.get(`${base}/worlds/:id/squad`, { preHandler: requireMember }, async (request) => football.squad(db, owner(request), params(request).id));

  app.get(`${base}/worlds/:id/players/:player`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: intId }).parse(request.params);
    return football.player(db, owner(request), params(request).id, player);
  });

  app.put(`${base}/worlds/:id/tactics`, { preHandler: requireMember }, async (request) =>
    football.setTactics(db, owner(request), params(request).id, setTacticsSchema.parse(request.body ?? {}))
  );

  app.get(`${base}/worlds/:id/competitions`, { preHandler: requireMember }, async (request) => football.competitions(db, owner(request), params(request).id));

  app.get(`${base}/worlds/:id/fixtures`, { preHandler: requireMember }, async (request) => {
    const { club } = z.object({ club: intId.optional() }).parse(request.query ?? {});
    return football.fixtures(db, owner(request), params(request).id, club);
  });

  app.get(`${base}/worlds/:id/finances`, { preHandler: requireMember }, async (request) => football.finances(db, owner(request), params(request).id));

  app.post(`${base}/worlds/:id/play`, { preHandler: requireMember }, async (request) =>
    football.playNext(db, owner(request), params(request).id, playSchema.parse(request.body ?? {}))
  );

  app.post(`${base}/worlds/:id/resume`, { preHandler: requireMember }, async (request) =>
    football.resume(db, owner(request), params(request).id, resumeSchema.parse(request.body ?? {}))
  );

  app.post(`${base}/worlds/:id/observe`, { preHandler: requireMember }, async (request) => football.observe(db, owner(request), params(request).id));

  app.post(`${base}/worlds/:id/change`, { preHandler: requireMember }, async (request) =>
    football.change(db, owner(request), params(request).id, resumeSchema.extend({ step: z.number().int().min(0) }).parse(request.body ?? {}))
  );

  app.get(`${base}/worlds/:id/match-now`, { preHandler: requireMember }, async (request) => {
    const { step } = z.object({ step: z.coerce.number().int().min(0) }).parse(request.query);
    return football.matchNow(db, owner(request), params(request).id, step);
  });

  app.post(`${base}/worlds/:id/finish`, { preHandler: requireMember }, async (request) =>
    football.finish(db, owner(request), params(request).id, z.object(dateSchema).parse(request.body ?? {}))
  );

  app.post(`${base}/worlds/:id/play-to`, { preHandler: requireMember }, async (request) =>
    football.playTo(db, owner(request), params(request).id, playToSchema.parse(request.body ?? {}))
  );

  // The board: the objective, the member's record, job offers.
  app.get(`${base}/worlds/:id/board`, { preHandler: requireMember }, async (request) => football.board(db, owner(request), params(request).id));

  // Asking the board for more, and moving money between the budgets.
  app.post(`${base}/worlds/:id/board/ask`, { preHandler: requireMember }, async (request) => {
    const { kind, amount } = z.object({ kind: z.enum(["transfer", "wages"]), amount: z.number().int().min(1).max(1_000_000_000) }).parse(request.body ?? {});
    return football.askBoard(db, owner(request), params(request).id, kind, amount);
  });

  app.post(`${base}/worlds/:id/board/move`, { preHandler: requireMember }, async (request) => {
    const { from, amount } = z.object({ from: z.enum(["transfer", "wages"]), amount: z.number().int().min(1).max(1_000_000_000) }).parse(request.body ?? {});
    return football.moveBudget(db, owner(request), params(request).id, from, amount);
  });

  app.post(`${base}/worlds/:id/board/jobs`, { preHandler: requireMember }, async (request) => {
    const { club, accept } = z.object({ club: z.number().int().min(1).optional(), accept: z.boolean() }).parse(request.body ?? {});
    if (!accept) return football.turnDownJobs(db, owner(request), params(request).id);
    // No club named is no club offered: a 400 from takeJob.
    return football.takeJob(db, owner(request), params(request).id, club ?? 0);
  });

  app.put(`${base}/worlds/:id/board/settings`, { preHandler: requireMember }, async (request) => {
    const { jobOffers } = z.object({ jobOffers: z.boolean() }).parse(request.body ?? {});
    return football.setJobOffers(db, owner(request), params(request).id, jobOffers);
  });

  // Transfers: the market, and the member's buying, listing, bids and releases.
  app.get(`${base}/worlds/:id/transfers`, { preHandler: requireMember }, async (request) => {
    const query = z.object({
      group: z.enum(["GK", "D", "M", "A"]).optional(),
      source: z.enum(["list", "free", "all"]).optional(),
      free: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
      maxFee: z.coerce.number().int().min(0).optional(),
      maxAge: z.coerce.number().int().min(16).max(45).optional()
    }).parse(request.query ?? {});
    return football.transfers(db, owner(request), params(request).id, query);
  });

  // Talks: the fee with his club, then his terms; or a new contract for one of the member's own.
  app.get(`${base}/worlds/:id/talks/:player`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: intId }).parse(request.params);
    const { kind } = z.object({ kind: z.enum(["join", "renew"]).default("join") }).parse(request.query ?? {});
    return football.talks(db, owner(request), params(request).id, player, kind);
  });

  app.post(`${base}/worlds/:id/talks/fee`, { preHandler: requireMember }, async (request) => {
    const { player, fee, sellOn, swap } = z.object({
      player: z.number().int().min(1),
      fee: z.number().int().min(0).max(1e10),
      sellOn: z.number().int().min(0).max(50).default(0),
      // One of the member's players, who goes the other way.
      swap: z.number().int().min(1).optional()
    }).parse(request.body ?? {});
    return football.offerFee(db, owner(request), params(request).id, player, fee, sellOn, swap);
  });

  app.post(`${base}/worlds/:id/talks/call-off`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: z.number().int().min(1) }).parse(request.body ?? {});
    return football.callOff(db, owner(request), params(request).id, player);
  });

  const termsSchema = z.object({ player: z.number().int().min(1), wage: z.number().int().min(0).max(1e8), years: z.number().int().min(1).max(5) });

  app.post(`${base}/worlds/:id/talks/terms`, { preHandler: requireMember }, async (request) => {
    const { player, wage, years } = termsSchema.parse(request.body ?? {});
    return football.offerTerms(db, owner(request), params(request).id, player, wage, years);
  });

  app.post(`${base}/worlds/:id/talks/renew`, { preHandler: requireMember }, async (request) => {
    const { player, wage, years } = termsSchema.parse(request.body ?? {});
    return football.renewContract(db, owner(request), params(request).id, player, wage, years);
  });

  app.put(`${base}/worlds/:id/transfers/listed`, { preHandler: requireMember }, async (request) => {
    const { player, price } = z.object({ player: z.number().int().min(1), price: z.number().int().min(0).max(1e9).nullable() }).parse(request.body ?? {});
    return football.listPlayer(db, owner(request), params(request).id, player, price);
  });

  app.post(`${base}/worlds/:id/transfers/bids`, { preHandler: requireMember }, async (request) => {
    const { player, club, accept, counter } = z.object({ player: z.number().int().min(1), club: z.number().int().min(1), accept: z.boolean(), counter: z.number().int().min(0).max(1e10).optional() }).parse(request.body ?? {});
    return football.answerBid(db, owner(request), params(request).id, player, club, accept, counter);
  });

  // Another member's player: a bid waits for their answer.
  app.post(`${base}/worlds/:id/transfers/member-bid`, { preHandler: requireMember }, async (request) => {
    // With a player going the other way the cash may be nothing, or asked for (negative).
    const { player, fee, swap } = z.object({ player: z.number().int().min(1), fee: z.number().int().min(-1e10).max(1e10), swap: z.number().int().min(1).optional() })
      .refine((bid) => bid.fee > 0 || bid.swap !== undefined)
      .parse(request.body ?? {});
    return football.bidForPlayer(db, owner(request), params(request).id, player, fee, swap);
  });

  app.post(`${base}/worlds/:id/transfers/member-bid/withdraw`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: z.number().int().min(1) }).parse(request.body ?? {});
    return football.withdrawBid(db, owner(request), params(request).id, player);
  });

  app.post(`${base}/worlds/:id/scout`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: z.number().int().min(1) }).parse(request.body ?? {});
    return football.scoutPlayer(db, owner(request), params(request).id, player);
  });

  // The ground: its stands and training ground, and building them up.
  app.get(`${base}/worlds/:id/ground`, { preHandler: requireMember }, async (request) => football.ground(db, owner(request), params(request).id));

  app.post(`${base}/worlds/:id/ground/build`, { preHandler: requireMember }, async (request) => {
    const side = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
    const { project } = z.object({
      project: z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("stand"), side }),
        z.object({ kind: z.literal("roof"), side }),
        z.object({ kind: z.literal("floodlights") }),
        z.object({ kind: z.literal("training") }),
        z.object({ kind: z.literal("academy") })
      ])
    }).parse(request.body ?? {});
    return football.build(db, owner(request), params(request).id, project);
  });

  // Training: the staff of coaches and the club's training.
  app.get(`${base}/worlds/:id/training`, { preHandler: requireMember }, async (request) => football.training(db, owner(request), params(request).id));

  app.put(`${base}/worlds/:id/training`, { preHandler: requireMember }, async (request) => {
    const body = z.object({ focus: z.enum(["balanced", "fitness", "attack", "defence", "technique"]), intensity: z.union([z.literal(0), z.literal(1), z.literal(2)]) }).parse(request.body ?? {});
    return football.setTraining(db, owner(request), params(request).id, body);
  });

  app.post(`${base}/worlds/:id/academy/sign`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: z.number().int().min(1) }).parse(request.body ?? {});
    return football.signProspect(db, owner(request), params(request).id, player);
  });

  app.post(`${base}/worlds/:id/academy/release`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: z.number().int().min(1) }).parse(request.body ?? {});
    return football.releaseProspect(db, owner(request), params(request).id, player);
  });

  app.post(`${base}/worlds/:id/coaches`, { preHandler: requireMember }, async (request) => {
    const { coach } = z.object({ coach: z.number().int().min(1) }).parse(request.body ?? {});
    return football.hireCoach(db, owner(request), params(request).id, coach);
  });

  app.post(`${base}/worlds/:id/coaches/:coach/renew`, { preHandler: requireMember }, async (request) => {
    const { id, coach } = z.object({ id: z.string(), coach: z.coerce.number().int().min(1) }).parse(request.params);
    return football.renewCoach(db, owner(request), id, coach);
  });

  app.delete(`${base}/worlds/:id/coaches/:coach`, { preHandler: requireMember }, async (request) => {
    const { id, coach } = z.object({ id: z.string(), coach: z.coerce.number().int().min(1) }).parse(request.params);
    return football.dismissCoach(db, owner(request), id, coach);
  });

  // Loans: borrow another club's spare player, or offer one of your own.
  app.post(`${base}/worlds/:id/loans/borrow`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: z.number().int().min(1) }).parse(request.body ?? {});
    return football.borrowPlayer(db, owner(request), params(request).id, player);
  });

  app.put(`${base}/worlds/:id/loans/offered`, { preHandler: requireMember }, async (request) => {
    const { player, on } = z.object({ player: z.number().int().min(1), on: z.boolean() }).parse(request.body ?? {});
    return football.offerForLoan(db, owner(request), params(request).id, player, on);
  });

  app.post(`${base}/worlds/:id/transfers/release`, { preHandler: requireMember }, async (request) => {
    const { player } = z.object({ player: z.number().int().min(1) }).parse(request.body ?? {});
    return football.releasePlayer(db, owner(request), params(request).id, player);
  });

  app.get(`${base}/worlds/:id/matches/:fixture`, { preHandler: requireMember }, async (request) => {
    const { fixture } = z.object({ fixture: intId }).parse(request.params);
    return football.match(db, owner(request), params(request).id, fixture);
  });

  app.put(`${base}/worlds/:id/matches/:fixture/star`, { preHandler: requireMember }, async (request) => {
    const { fixture } = z.object({ fixture: intId }).parse(request.params);
    const { starred } = z.object({ starred: z.boolean() }).parse(request.body ?? {});
    football.starMatch(db, owner(request), params(request).id, fixture, starred);
    return { ok: true };
  });

  // ── Pictures from an imported roster (football-pictures.ts) ──
  app.post(`${base}/worlds/:id/pictures`, { preHandler: requireMember, bodyLimit: pictures.PICTURES_BODY_LIMIT }, async (request) => {
    const body = z.object({
      pictures: z.array(z.object({ name: z.string().min(1).max(300), data: z.string().max(Math.ceil(pictures.GROUND_PICTURE_MAX * 1.4)) })).min(1).max(pictures.PICTURES_PER_UPLOAD)
    }).parse(request.body ?? {});
    return pictures.uploadPictures(db, owner(request), params(request).id, body.pictures);
  });

  app.get(`${base}/worlds/:id/pictures/:name`, { preHandler: requireMember }, async (request, reply) => {
    const { name } = z.object({ name: z.string().min(1).max(120) }).parse(request.params);
    const picture = pictures.worldPicture(db, owner(request), params(request).id, name);
    // A name can be given a new picture: the ETag (its hash) tells the browser.
    return reply.type(picture.type).header("Cache-Control", "private, max-age=60, stale-while-revalidate=86400").header("ETag", `"${picture.hash}"`).send(picture.data);
  });

  // ── The library (football-library.ts) ──
  const asker = (request: FastifyRequest): library.Asker => ({ id: owner(request), admin: request.identity!.role === "admin" });
  const itemId = (request: FastifyRequest) => z.object({ item: z.string().min(1).max(40) }).parse(request.params).item;

  app.get(`${base}/library`, { preHandler: requireMember }, async (request) => library.listLibrary(db, asker(request)));

  app.post(`${base}/library`, { preHandler: requireMember, bodyLimit: ROSTER_BODY_LIMIT }, async (request, reply) => {
    const { roster } = z.object({ roster: z.unknown() }).parse(request.body ?? {});
    return reply.code(201).send(library.addItem(db, asker(request), roster));
  });

  app.put(`${base}/library/:item`, { preHandler: requireMember, bodyLimit: ROSTER_BODY_LIMIT }, async (request) => {
    const { roster } = z.object({ roster: z.unknown() }).parse(request.body ?? {});
    return library.replaceItem(db, asker(request), itemId(request), roster);
  });

  app.post(`${base}/library/:item/copy`, { preHandler: requireMember }, async (request, reply) =>
    reply.code(201).send(library.copyItem(db, asker(request), itemId(request))));

  // One picture at a time, from inside a career.
  const target = z.union([
    z.object({ kind: z.enum(["logo", "ground"]), club: z.number().int().min(1) }),
    z.object({ kind: z.literal("player"), player: z.number().int().min(1) })
  ]);

  app.get(`${base}/worlds/:id/picture-board`, { preHandler: requireMember }, async (request) => {
    const { club } = z.object({ club: z.coerce.number().int().min(1) }).parse(request.query);
    return library.picturesOf(db, asker(request), params(request).id, club);
  });

  app.put(`${base}/worlds/:id/picture`, { preHandler: requireMember, bodyLimit: 2 * 1024 * 1024 }, async (request) => {
    const body = z.object({ target, data: z.string().min(1).max(Math.ceil(pictures.GROUND_PICTURE_MAX * 1.4)) }).parse(request.body ?? {});
    return library.setPicture(db, asker(request), params(request).id, body.target, body.data);
  });

  app.delete(`${base}/worlds/:id/picture`, { preHandler: requireMember }, async (request) => {
    const { kind, club, player } = z.object({ kind: z.enum(["logo", "ground", "player"]), club: z.coerce.number().int().min(1).optional(), player: z.coerce.number().int().min(1).optional() }).parse(request.query);
    const which = kind === "player" ? target.parse({ kind, player }) : target.parse({ kind, club });
    return library.clearPicture(db, asker(request), params(request).id, which);
  });

  app.get(`${base}/library/:item/names`, { preHandler: requireMember }, async (request) => library.itemPictureNames(db, itemId(request)));

  app.delete(`${base}/library/:item`, { preHandler: requireMember }, async (request) => library.deleteItem(db, asker(request), itemId(request)));

  app.post(`${base}/library/:item/pictures`, { preHandler: requireMember, bodyLimit: pictures.PICTURES_BODY_LIMIT }, async (request) => {
    const body = z.object({
      pictures: z.array(z.object({ name: z.string().min(1).max(300), data: z.string().max(Math.ceil(pictures.GROUND_PICTURE_MAX * 1.4)) })).min(1).max(pictures.PICTURES_PER_UPLOAD)
    }).parse(request.body ?? {});
    return library.uploadItemPictures(db, asker(request), itemId(request), body.pictures);
  });

  // ── Shared worlds (football-shared.ts) ──
  const memberId = z.string().min(1).max(128);

  app.post(`${base}/worlds/:id/invite`, { preHandler: requireMember }, async (request) => {
    const { members } = z.object({ members: z.array(memberId).min(1).max(shared.MEMBERS_MAX) }).parse(request.body ?? {});
    return shared.invite(db, owner(request), params(request).id, members);
  });

  app.post(`${base}/worlds/:id/join`, { preHandler: requireMember }, async (request) => shared.join(db, owner(request), params(request).id));

  app.post(`${base}/worlds/:id/decline`, { preHandler: requireMember }, async (request) => {
    shared.decline(db, owner(request), params(request).id);
    return { ok: true };
  });

  // A member leaving (their own id), or the owner removing one or withdrawing an invitation.
  app.delete(`${base}/worlds/:id/members/:member`, { preHandler: requireMember }, async (request) => {
    const { member } = z.object({ member: memberId }).parse(request.params);
    shared.removeMember(db, owner(request), params(request).id, member);
    return { ok: true };
  });

  app.post(`${base}/worlds/:id/ready`, { preHandler: requireMember }, async (request) =>
    shared.setReady(db, owner(request), params(request).id, z.object({ ...dateSchema, ready: z.boolean() }).parse(request.body ?? {}))
  );

  app.post(`${base}/worlds/:id/play-now`, { preHandler: requireMember }, async (request) =>
    shared.playNow(db, owner(request), params(request).id, z.object(dateSchema).parse(request.body ?? {}))
  );

  app.put(`${base}/worlds/:id/schedule`, { preHandler: requireMember }, async (request) => {
    const input = z.object({ at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(), timeZone: z.string().min(1).max(64) }).parse(request.body ?? {});
    return shared.setSchedule(db, owner(request), params(request).id, input);
  });

  // Scheduled dates: a look each minute for any shared world whose time has come.
  const timer = setInterval(() => {
    shared.playDue(db, new Date(), (worldId, err) => app.log.warn({ worldId, err }, "football: a scheduled date failed"));
  }, 60_000);
  timer.unref();
  app.addHook("onClose", async () => clearInterval(timer));
}
