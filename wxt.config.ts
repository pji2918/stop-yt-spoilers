import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
    modules: ["@wxt-dev/module-react"],
    manifest: {
        // 설명 매칭에 쓰는 RegExp.escape를 지원하는 최소 버전
        minimum_chrome_version: "136",
        permissions: ["storage"],
        browser_specific_settings: {
            gecko: {
                id: "son77391@gmail.com",
                strict_min_version: "134.0",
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
