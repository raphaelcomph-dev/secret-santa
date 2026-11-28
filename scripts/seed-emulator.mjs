// Fills the local emulators with a drawn example group, with participants at different steps, so every screen has
// something to show right after `npm run dev`. Talks only to the emulators of the demo project.
import { draw } from '../src/app/domain/draw.ts';
import { hashPassword } from '../src/app/domain/participant-password.ts';
import { randomId } from '../src/app/domain/random-id.ts';

const PROJECT = 'demo-secret-santa';
const DATABASE = 'quem-tirou-quem';
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const FIRESTORE = process.env.FIRESTORE_EMULATOR_HOST;
if (!AUTH || !FIRESTORE) {
    console.error('✖ the seed only runs inside `firebase emulators:exec` (npm run dev).');
    process.exit(1);
}

const APP_URL = 'http://localhost:4200';
const PARTICIPANT_PASSWORD = '1234';
const group = { code: 'natal-exemplo', name: 'Natal Família Exemplo', adminPassword: 'teste123' };

// Vó Lia receives her link on Bia's WhatsApp and Caio (5 years old) on his mother Rebeca's. Davi has no number yet, and
// Lucas is linked to him: their links are copied or sent together.
const participants = [
    { id: 'raphael', name: 'Raphael', phone: '81999990001', rule: { kind: 'all' } },
    { id: 'rebeca', name: 'Rebeca', phone: '81999990002', rule: { kind: 'except', ids: ['raphael'] } },
    { id: 'vo-lia', name: 'Vó Lia', sameWhatsAppAs: 'bia', rule: { kind: 'all' } },
    { id: 'bia', name: 'Bia', phone: '81999990004', rule: { kind: 'all' } },
    { id: 'caio', name: 'Caio', sameWhatsAppAs: 'rebeca', rule: { kind: 'only', ids: ['vo-lia', 'bia'] } },
    { id: 'davi', name: 'Davi', rule: { kind: 'all' } },
    { id: 'lucas', name: 'Lucas', sameWhatsAppAs: 'davi', rule: { kind: 'all' } },
].map((participant) => ({ ...participant, wishId: randomId() }));

// Who already opened the link (with PARTICIPANT_PASSWORD) and what they asked for; the others have not opened it yet.
const progress = {
    raphael: { wish: 'Um livro de ficção científica' },
    rebeca: { wish: '' },
    bia: { wish: 'Perfume ou uma planta para a varanda' },
};

async function call(url, init) {
    const response = await fetch(url, init);
    if (!response.ok) {
        throw new Error(`${init?.method ?? 'GET'} ${url} → ${response.status} ${await response.text()}`);
    }
    return response;
}

function toValue(value) {
    if (value === null) return { nullValue: null };
    if (value instanceof Date) return { timestampValue: value.toISOString() };
    if (typeof value === 'string') return { stringValue: value };
    if (typeof value === 'boolean') return { booleanValue: value };
    if (Number.isInteger(value)) return { integerValue: String(value) };
    if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
    return { mapValue: { fields: toFields(value) } };
}

function toFields(object) {
    return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, toValue(value)]));
}

function putDocument(path, data) {
    return call(`http://${FIRESTORE}/v1/projects/${PROJECT}/databases/${DATABASE}/documents/${path}`, {
        method: 'PATCH',
        // "owner" is the emulator's admin token: it writes without going through the rules.
        headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: toFields(data) }),
    });
}

await call(`http://${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/${DATABASE}/documents`, { method: 'DELETE' });
await call(`http://${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
await call(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${group.code}@secret-santa.invalid`, password: group.adminPassword }),
});

const now = new Date();
const result = draw(participants);
const byId = new Map(participants.map((participant) => [participant.id, participant]));
const links = {};
for (const participant of participants) {
    const receiver = byId.get(result.get(participant.id));
    const token = randomId();
    links[participant.id] = token;
    const opened = progress[participant.id];
    const password = opened ? await hashPassword(PARTICIPANT_PASSWORD) : null;
    await putDocument(`links/${token}`, {
        groupCode: group.code,
        groupName: group.name,
        participantName: participant.name,
        receiverName: receiver.name,
        wishId: participant.wishId,
        receiverWishId: receiver.wishId,
        passwordSalt: password?.salt ?? null,
        passwordHash: password?.hash ?? null,
        passwordSetAt: opened ? now : null,
        viewedAt: opened ? now : null,
    });
    await putDocument(`wishes/${participant.wishId}`, {
        groupCode: group.code,
        text: opened?.wish ?? '',
        updatedAt: opened?.wish ? now : null,
    });
}
await putDocument(`groups/${group.code}`, { name: group.name, participants, status: 'drawn', links, createdAt: now, drawnAt: now });

const width = Math.max(...participants.map((participant) => participant.name.length));
console.log(`
🎁 Grupo de exemplo: ${group.name}
   Administrador: ${APP_URL}/entrar?codigo=${group.code}  (código ${group.code}, senha ${group.adminPassword})
   Participantes (os que já abriram usam a senha ${PARTICIPANT_PASSWORD}):
${participants
    .map((participant) => {
        const state = progress[participant.id] ? 'já abriu' : 'ainda não abriu';
        return `     ${participant.name.padEnd(width)}  ${APP_URL}/amigo/${links[participant.id]}  (${state})`;
    })
    .join('\n')}
`);
