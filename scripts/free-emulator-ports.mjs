// Runs before `npm run dev`. An emulator that did not shut down cleanly leaves its java process holding the ports, and
// firebase-tools refuses to start. Instead of hunting the PID, it offers to kill whatever listens on a port declared in
// firebase.json. With `--check` (tests), it only points at the port.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const emulators = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')).emulators ?? {};
const ports = Object.values(emulators)
    .flatMap((emulator) => [emulator?.port, emulator?.websocketPort])
    .filter(Number.isInteger);

function listeningPids(port) {
    try {
        const output = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        });
        return output.split('\n').filter(Boolean).map(Number);
    } catch {
        // lsof exits with 1 when nothing listens on the port.
        return [];
    }
}

function commandOf(pid) {
    try {
        const command = execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' }).trim();
        return command.length > 120 ? `${command.slice(0, 117)}...` : command;
    } catch {
        return '(unknown)';
    }
}

function isAlive(pid) {
    try {
        process.kill(pid, 0);
        return true;
    } catch {
        return false;
    }
}

async function waitForExit(pids, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (pids.some(isAlive) && Date.now() < deadline) {
        await sleep(200);
    }
    return pids.filter(isAlive);
}

const holders = new Map();
for (const port of ports) {
    for (const pid of listeningPids(port)) {
        holders.set(pid, [...(holders.get(pid) ?? []), port]);
    }
}

if (holders.size === 0) {
    process.exit(0);
}

const pids = [...holders.keys()];
console.log('\nEmulator ports already in use:');
for (const [pid, held] of holders) {
    console.log(`  port ${held.join(', ')} ← PID ${pid}: ${commandOf(pid)}`);
}

// Tests only check: whoever holds the port may be a running `npm run dev`, which is not killed without asking.
if (process.argv.includes('--check')) {
    console.error('\n✖ the emulators need these ports. Stop what holds them (e.g. `npm run dev`) and run again.\n');
    process.exit(1);
}

if (!process.stdin.isTTY) {
    console.error(`\n✖ cannot ask without a terminal. Free the ports with: kill ${pids.join(' ')}\n`);
    process.exit(1);
}

const readline = createInterface({ input: process.stdin, output: process.stdout });
const question = `\nKill ${pids.length === 1 ? 'it' : 'them'} and continue? [y/N] `;
// Ctrl+D rejects the question; it counts as "no".
const answer = (await readline.question(question).catch(() => '')).trim().toLowerCase();
readline.close();

if (!['y', 'yes', 's', 'sim'].includes(answer)) {
    console.error('\n✖ aborted: the emulators need these ports.\n');
    process.exit(1);
}

for (const pid of pids) {
    process.kill(pid, 'SIGTERM');
}
let survivors = await waitForExit(pids, 5000);
for (const pid of survivors) {
    process.kill(pid, 'SIGKILL');
}
survivors = await waitForExit(survivors, 2000);
if (survivors.length > 0) {
    console.error(`\n✖ could not kill PID ${survivors.join(', ')}.\n`);
    process.exit(1);
}
console.log('Ports freed.\n');
