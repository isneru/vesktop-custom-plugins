import definePlugin, { PluginNative } from "@utils/types";
import { UserSettingsActionCreators, UserSettingsProtoStore } from "@webpack/common";

const Native = VencordNative.pluginHelpers.FavoriteGifs as PluginNative<typeof import("./native")>;

// UserSettingsType.FRECENCY_AND_FAVORITES_SETTINGS
const FRECENCY = 2;

function save() {
    if (!UserSettingsProtoStore.hasLoaded(FRECENCY)) return;
    const gifs = UserSettingsProtoStore.frecencyWithoutFetchingLatest.favoriteGifs?.gifs ?? {};
    const urls = Object.values(gifs as Record<string, { src: string; order: number; }>)
        .sort((a, b) => a.order - b.order)
        .map(g => g.src);
    Native.save(urls);
}

export default definePlugin({
    name: "FavoriteGifs",
    description: "Save the favourite GIFs' URLs to ~/.cache/phone-stickers/favourites for the phone's sticker packs",
    authors: [{ name: "isneru", id: 0n }],

    start() {
        UserSettingsProtoStore.addChangeListener(save);
        // Discord only fetches favourites when the GIF picker first opens.
        UserSettingsActionCreators.FrecencyUserSettingsActionCreators.loadIfNecessary?.();
        save();
    },

    stop() {
        UserSettingsProtoStore.removeChangeListener(save);
    },
});
