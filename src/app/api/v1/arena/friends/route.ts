import { z } from "zod";
import { endpoint, jsonBody } from "@/lib/server/http";
import { getDb } from "@/lib/server/db";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { DomainError } from "@/lib/server/errors";

const inputSchema = z.object({ action: z.enum(["request", "accept", "decline"]), email: z.email().optional(), targetId: z.uuid().optional(), connectionId: z.uuid().optional() }).strict();

export async function GET(request: Request) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const db = getDb();
    const search = new URL(request.url).searchParams.get("q")?.trim() || "";
    if (search.length >= 2) {
      const people = await db.user.findMany({ where: { role: "STUDENT", id: { not: principal.id }, name: { contains: search, mode: "insensitive" } }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 8 });
      const relationships = await db.friendConnection.findMany({ where: { OR: [{ requesterId: principal.id, addresseeId: { in: people.map((person) => person.id) } }, { addresseeId: principal.id, requesterId: { in: people.map((person) => person.id) } }] }, select: { id: true, requesterId: true, addresseeId: true, status: true } });
      return { people: people.map((person) => { const relationship = relationships.find((item) => item.requesterId === person.id || item.addresseeId === person.id); return { id: person.id, name: person.name || "OpenMind student", relationship: relationship ? { connectionId: relationship.id, status: relationship.status, direction: relationship.requesterId === principal.id ? "outgoing" : "incoming" } : null }; }) };
    }
    const [connections, incoming, people] = await Promise.all([
      db.friendConnection.findMany({ where: { status: "ACCEPTED", OR: [{ requesterId: principal.id }, { addresseeId: principal.id }] }, include: { requester: { select: { id: true, name: true, arenaState: { select: { totalXp: true, currentStreak: true } } } }, addressee: { select: { id: true, name: true, arenaState: { select: { totalXp: true, currentStreak: true } } } } }, orderBy: { updatedAt: "desc" } }),
      db.friendConnection.findMany({ where: { addresseeId: principal.id, status: "PENDING" }, select: { id: true, requester: { select: { name: true } }, createdAt: true }, orderBy: { createdAt: "desc" } }),
      db.user.findMany({ where: { role: "STUDENT", id: { not: principal.id } }, select: { id: true, name: true }, orderBy: { createdAt: "desc" }, take: 8 }),
    ]);
    const relationships = await db.friendConnection.findMany({ where: { OR: [{ requesterId: principal.id, addresseeId: { in: people.map((person) => person.id) } }, { addresseeId: principal.id, requesterId: { in: people.map((person) => person.id) } }] }, select: { id: true, requesterId: true, addresseeId: true, status: true } });
    return { friends: connections.map((connection) => { const friend = connection.requesterId === principal.id ? connection.addressee : connection.requester; return { connectionId: connection.id, name: friend.name || "OpenMind student", totalXp: friend.arenaState?.totalXp ?? 0, currentStreak: friend.arenaState?.currentStreak ?? 0 }; }), incoming: incoming.map((request) => ({ connectionId: request.id, name: request.requester.name || "OpenMind student", createdAt: request.createdAt.toISOString() })), people: people.map((person) => { const relationship = relationships.find((item) => item.requesterId === person.id || item.addresseeId === person.id); return { id: person.id, name: person.name || "OpenMind student", relationship: relationship ? { connectionId: relationship.id, status: relationship.status, direction: relationship.requesterId === principal.id ? "outgoing" : "incoming" } : null }; }) };
  });
}

export async function POST(request: Request) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const input = inputSchema.parse(await jsonBody(request));
    const db = getDb();
    if (input.action === "request") {
      if (!input.email && !input.targetId) throw new DomainError("INVALID_INPUT", "Search for a student or enter their email address.", 422);
      const target = await db.user.findFirst({ where: input.targetId ? { id: input.targetId } : { email: input.email!.toLowerCase() }, select: { id: true, role: true } });
      if (!target || target.role !== "STUDENT") throw new DomainError("FRIEND_NOT_FOUND", "No student account was found for that email.", 404);
      if (target.id === principal.id) throw new DomainError("INVALID_INPUT", "You cannot add yourself.", 422);
      const existing = await db.friendConnection.findFirst({ where: { OR: [{ requesterId: principal.id, addresseeId: target.id }, { requesterId: target.id, addresseeId: principal.id }] } });
      if (existing?.status === "ACCEPTED") throw new DomainError("ALREADY_CONNECTED", "You are already friends.", 409);
      if (existing?.status === "PENDING") throw new DomainError("REQUEST_EXISTS", "A friend request is already pending.", 409);
      if (existing?.status === "DECLINED") {
        await db.friendConnection.update({ where: { id: existing.id }, data: { requesterId: principal.id, addresseeId: target.id, status: "PENDING" } });
        return { message: "Friend request sent again." };
      }
      await db.friendConnection.create({ data: { requesterId: principal.id, addresseeId: target.id } });
      return { message: "Friend request sent." };
    }
    if (!input.connectionId) throw new DomainError("INVALID_INPUT", "Choose a friend request.", 422);
    const connection = await db.friendConnection.findUnique({ where: { id: input.connectionId } });
    if (!connection || connection.addresseeId !== principal.id || connection.status !== "PENDING") throw new DomainError("REQUEST_NOT_FOUND", "That friend request is no longer available.", 404);
    await db.friendConnection.update({ where: { id: connection.id }, data: { status: input.action === "accept" ? "ACCEPTED" : "DECLINED" } });
    return { message: input.action === "accept" ? "Friend added." : "Friend request declined." };
  });
}
