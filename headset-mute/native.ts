import { mkdirSync, readFileSync, watch } from "fs";
import { join } from "path";

// Written by the flake's headset-mute daemon: "1" muted, "0" unmuted, absent when
// it is not polling (no call, headset off or unplugged).
const DIR = join(process.env.XDG_RUNTIME_DIR || "/tmp", "headset-mute");
const FILE = join(DIR, "state");

type State = boolean | null;

function read(): State {
    try {
        const v = readFileSync(FILE, "utf8").trim();
        return v === "1" ? true : v === "0" ? false : null;
    } catch {
        return null;
    }
}

let current = read();
let waiters: (() => void)[] = [];

function changed() {
    const next = read();
    if (next === current) return;
    current = next;
    for (const wake of waiters.splice(0)) wake();
}

try {
    mkdirSync(DIR, { recursive: true });
    // The daemon replaces the file by rename, so watch the directory, not the inode.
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
