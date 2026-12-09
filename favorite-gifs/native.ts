import { mkdirSync, renameSync, writeFileSync } from "fs";
import { homedir } from "os";
import { dirname, join } from "path";

const PATH = join(
    process.env.XDG_CACHE_HOME || join(homedir(), ".cache"),
    "phone-stickers",
    "favourites",
);

let last = "";

export function save(_: Electron.IpcMainInvokeEvent, urls: string[]) {
    const text = urls.map(url => url + "\n").join("");
    if (text === last) return;
    mkdirSync(dirname(PATH), { recursive: true });
    writeFileSync(PATH + ".part", text);
    renameSync(PATH + ".part", PATH);
    last = text;
}
