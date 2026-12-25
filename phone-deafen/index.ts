import definePlugin, { PluginNative } from "@utils/types";
import { findByPropsLazy } from "@webpack";
import { MediaEngineStore, SelectedChannelStore } from "@webpack/common";

const Native = VencordNative.pluginHelpers.PhoneDeafen as PluginNative<typeof import("./native")>;

// The same action the deafen button calls, so the change syncs to the call.
const AudioActions = findByPropsLazy("toggleSelfDeaf", "toggleSelfMute");

let generation = 0;
// True only while a deafen made here is in effect, so one made by hand is left alone.
let ours = false;

function apply(onPhone: boolean) {
    const deaf = MediaEngineStore.isSelfDeaf();
    if (onPhone) {
        if (deaf || !SelectedChannelStore.getVoiceChannelId()) return;
        ours = true;
    } else {
        if (!ours) return;
        ours = false;
        if (!deaf) return;
    }
    AudioActions.toggleSelfDeaf({ location: "PhoneDeafen" });
}

async function follow(id: number) {
    let seen: boolean | undefined;
    while (id === generation) {
        const state = await Native.next(seen);
        if (id !== generation) return;
        seen = state;
        apply(state);
    }
}

export default definePlugin({
    name: "PhoneDeafen",
    description: "Deafen while a phone call is answered on this computer, and undo it afterwards",
    authors: [{ name: "isneru", id: 0n }],

    start() {
        follow(++generation);
    },

    stop() {
        generation++;
        apply(false);
    },
});
