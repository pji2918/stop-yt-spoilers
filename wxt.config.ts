import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
    modules: ["@wxt-dev/module-react"],
    manifest: {
        // RegExp.escape와 리스너가 반환한 Promise를 응답으로 쓰는 기능(Chrome 148+, 단계적 배포라 152로 설정)을 지원하는 최소 버전
        minimum_chrome_version: "152",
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
