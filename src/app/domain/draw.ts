export const MIN_PARTICIPANTS = 3;

export type ParticipantRule = { kind: 'all' } | { kind: 'except'; ids: string[] } | { kind: 'only'; ids: string[] };

export interface DrawParticipant {
    id: string;
    rule: ParticipantRule;
}

export interface ForcedResult {
    giverId: string;
    receiverId: string;
}

export type DrawAnalysis =
    | { status: 'too-few' }
    | { status: 'impossible'; withoutOptions: string[]; nobodyCanDraw: string[] }
    | { status: 'ok'; forced: ForcedResult[] };

type Allowed = ReadonlyMap<string, readonly string[]>;

export function allowedReceivers(participants: readonly DrawParticipant[]): Map<string, string[]> {
    const ids = participants.map((participant) => participant.id);
    return new Map(
        participants.map(({ id, rule }) => {
            const others = ids.filter((other) => other !== id);
            if (rule.kind === 'all') {
                return [id, others];
            }
            const listed = new Set(rule.ids);
            return [id, others.filter((other) => listed.has(other) === (rule.kind === 'only'))];
        }),
    );
}

// The family wants a single circle: following who each one drew passes through everybody before coming back, with no
// smaller circle inside. That is a Hamiltonian cycle over the allowed draws, found by backtracking with the visiting
// order shuffled. Exponential in the worst case, but family groups are small and the pruning below cuts dead ends
// early (see the 30-people test).
function findCircle(allowed: Allowed, random: (() => number) | null, firstDraw?: ForcedResult): string[] | null {
    const ids = [...allowed.keys()];
    const start = firstDraw?.giverId ?? ids[0];
    const givers = new Map(ids.map((id) => [id, ids.filter((giver) => allowed.get(giver)?.includes(id))]));
    const path = [start];
    const inPath = new Set(path);

    // Everyone still out of the path needs someone left who can draw them and someone left they can draw.
    const stillReachable = (current: string): boolean =>
        ids.every(
            (id) =>
                inPath.has(id) ||
                ((givers.get(id) ?? []).some((giver) => giver === current || !inPath.has(giver)) &&
                    (allowed.get(id) ?? []).some((receiver) => receiver === start || !inPath.has(receiver))),
        );

    const extend = (current: string): boolean => {
        if (path.length === ids.length) {
            return allowed.get(current)?.includes(start) ?? false;
        }
        const options = allowed.get(current) ?? [];
        const candidates =
            path.length === 1 && firstDraw
                ? options.filter((id) => id === firstDraw.receiverId)
                : random
                  ? shuffled(options, random)
                  : options;
        for (const next of candidates) {
            if (inPath.has(next)) {
                continue;
            }
            path.push(next);
            inPath.add(next);
            if (stillReachable(next) && extend(next)) {
                return true;
            }
            path.pop();
            inPath.delete(next);
        }
        return false;
    };

    return extend(start) ? path : null;
}

// A single circle needs every person to reach everyone else through the allowed draws, in both directions. Checking
// that first answers in an instant the groups split into families that never draw each other back, which would
// otherwise send the search through every ordering of each family.
function reachesEveryone(allowed: Allowed): boolean {
    const ids = [...allowed.keys()];
    const reached = (next: (id: string) => readonly string[]): number => {
        const seen = new Set([ids[0]]);
        const queue = [ids[0]];
        for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
            for (const other of next(id)) {
                if (!seen.has(other)) {
                    seen.add(other);
                    queue.push(other);
                }
            }
        }
        return seen.size;
    };
    const givers = (id: string) => ids.filter((giver) => allowed.get(giver)?.includes(id));
    return reached((id) => allowed.get(id) ?? []) === ids.length && reached(givers) === ids.length;
}

export function analyzeDraw(participants: readonly DrawParticipant[]): DrawAnalysis {
    if (participants.length < MIN_PARTICIPANTS) {
        return { status: 'too-few' };
    }
    const allowed = allowedReceivers(participants);
    const drawable = new Set([...allowed.values()].flat());
    const withoutOptions = [...allowed].filter(([, options]) => options.length === 0).map(([giver]) => giver);
    const nobodyCanDraw = participants.map((participant) => participant.id).filter((id) => !drawable.has(id));
    if (withoutOptions.length > 0 || nobodyCanDraw.length > 0 || !reachesEveryone(allowed) || !findCircle(allowed, null)) {
        return { status: 'impossible', withoutOptions, nobodyCanDraw };
    }

    const forced: ForcedResult[] = [];
    for (const [giverId, options] of allowed) {
        const feasible = options.filter((receiverId) => findCircle(allowed, null, { giverId, receiverId }));
        if (feasible.length === 1) {
            forced.push({ giverId, receiverId: feasible[0] });
        }
    }
    return { status: 'ok', forced };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

// Not exactly uniform over all valid circles, but every valid circle can come out, which is enough for a family draw.
export function draw(participants: readonly DrawParticipant[], random: () => number = Math.random): Map<string, string> {
    const analysis = analyzeDraw(participants);
    if (analysis.status !== 'ok') {
        throw new Error(`The draw is not possible: ${analysis.status}.`);
    }
    const circle = findCircle(allowedReceivers(participants), random);
    if (!circle) {
        throw new Error('No single circle found, although the analysis found one.');
    }
    const receiverOf = new Map(circle.map((giver, i) => [giver, circle[(i + 1) % circle.length]]));
    return new Map(participants.map(({ id }) => [id, receiverOf.get(id) as string]));
}
