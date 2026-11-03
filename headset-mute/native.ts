import { mkdirSync, readFileSync, watch } from "fs";
import { join } from "path";

// Written in place by the flake's headset-mute daemon: "1" muted, "0" unmuted,
// "-" unknown (headset off or dongle unplugged).
const DIR = join(process.env.XDG_RUNTIME_DIR || "/tmp", "headset-mute");
const FILE = join(DIR, "state");

type State = boolean | null;

// undefined is a torn read of the file mid-rewrite, which is skipped.
function read(): State | undefined {
    try {
        const v = readFileSync(FILE, "utf8").trim();
        return v === "1" ? true : v === "0" ? false : v === "-" ? null : undefined;
    } catch {
        return null;
    }
}

let current = read() ?? null;
let waiters: (() => void)[] = [];

function changed() {
    const next = read();
    if (next === undefined || next === current) return;
    current = next;
    for (const wake of waiters.splice(0)) wake();
}

try {
    mkdirSync(DIR, { recursive: true });
    // Watch the directory so the file can appear after Vesktop starts.
    watch(DIR, (_, name) => {
        if (name === "state") changed();
    });
} catch { }

// Long poll: resolves as soon as the state differs from what the renderer last saw.
// The renderer cannot be pushed to from here, so it keeps one of these pending.
export function next(_: Electron.IpcMainInvokeEvent, seen?: State): Promise<State> {
    if (seen === undefined || seen !== current) return Promise.resolve(current);
    return new Promise(resolve => waiters.push(() => resolve(current)));
}
