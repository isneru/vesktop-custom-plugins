import definePlugin, { PluginNative } from "@utils/types";
import { findByPropsLazy } from "@webpack";

const Native = VencordNative.pluginHelpers.HeadsetMute as PluginNative<typeof import("./native")>;

// setSelfMute rather than a toggle guarded by isSelfMute(): that getter also reports true
// until the audio engine starts, on the first call of a session, so a mute was skipped then.
const AudioActions = findByPropsLazy("toggleSelfMute", "setSelfMute");

let generation = 0;

function apply(muted: boolean | null) {
    if (muted == null) return;
    AudioActions.setSelfMute("default", muted);
}

async function follow(id: number) {
    let seen: boolean | null | undefined;
    while (id === generation) {
        const state = await Native.next(seen);
        if (id !== generation) return;
        seen = state;
        apply(state);
    }
}

export default definePlugin({
    name: "HeadsetMute",
    description: "Mirror the headset's hardware mic mute button into Discord's self mute",
    authors: [{ name: "isneru", id: 0n }],

    start() {
        follow(++generation);
    },

    stop() {
        generation++;
    },
});
