import { mkdirSync, readFileSync, watch } from "fs";
import { join } from "path";

// Written in place by the flake's phone call service: "1" while on a call, "0" otherwise.
const DIR = join(process.env.XDG_RUNTIME_DIR || "/tmp", "phone-call");
const FILE = join(DIR, "state");

// undefined is a torn read of the file mid-rewrite, which is skipped.
function read(): boolean | undefined {
    try {
        const v = readFileSync(FILE, "utf8").trim();
        return v === "1" ? true : v === "0" ? false : undefined;
    } catch {
        return false;
    }
}

let current = read() ?? false;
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
export function next(_: Electron.IpcMainInvokeEvent, seen?: boolean): Promise<boolean> {
    if (seen === undefined || seen !== current) return Promise.resolve(current);
    return new Promise(resolve => waiters.push(() => resolve(current)));
}
