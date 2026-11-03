import definePlugin, { PluginNative } from "@utils/types";
import { findByPropsLazy } from "@webpack";
import { MediaEngineStore } from "@webpack/common";

const Native = VencordNative.pluginHelpers.HeadsetMute as PluginNative<typeof import("./native")>;

// Discord's audio action creators: the same toggleSelfMute its mute button and
// Ctrl+Shift+M call, so the change syncs to the call and plays the usual sound.
const AudioActions = findByPropsLazy("toggleSelfMute", "setSelfMute");

let generation = 0;

function apply(muted: boolean | null) {
    if (muted == null) return;
    // Toggling mute while deafened also undeafens, which a headset press should not do.
    if (MediaEngineStore.isSelfDeaf()) return;
    if (MediaEngineStore.isSelfMute() === muted) return;
    AudioActions.toggleSelfMute({ location: "HeadsetMute" });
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
