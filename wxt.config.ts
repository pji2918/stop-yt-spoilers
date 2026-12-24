import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
    modules: ["@wxt-dev/module-react"],
    manifest: {
        // RegExp.escape와 리스너가 반환한 Promise를 응답으로 쓰는 기능(Chrome 148+, 단계적 배포라 152로 설정)을 지원하는 최소 버전
        minimum_chrome_version: "152",
        permissions: ["storage"],
        homepage_url: "https://github.com/pji2918/stop-yt-spoilers",
        default_locale: "ko",
        short_name: "stp-yt-spoil",
        browser_specific_settings: {
            gecko: {
                id: "son77391@gmail.com",
                // 데이터 전송 동의 창(permissions.request의 data_collection)을 쓰는 첫 데스크톱 버전
                strict_min_version: "140.0",
                data_collection_permissions: {
                    required: ["none"],
                    // Data API를 켜면 화면에 나온 영상의 ID를 Google에 보냄
                    optional: ["websiteContent"],
                },
            },
        },
    },
    manifestVersion: 3,
    vite: () => ({
        plugins: [tailwindcss()],
    }),
});
