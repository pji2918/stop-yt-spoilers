import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
    modules: ["@wxt-dev/module-react"],
    manifest: {
        permissions: ["storage"],
        browser_specific_settings: {
            gecko: {
                id: "son77391@gmail.com",
                data_collection_permissions: {
                    required: ["none"],
                },
            },
        },
    },
    manifestVersion: 3,
    vite: () => ({
        plugins: [tailwindcss()],
    }),
});
