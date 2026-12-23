import { checkApiKey, lookupVideos } from "../utils/dataApi";
import {
    isCheckApiKeyMessage,
    isLookupVideosMessage,
    isRecordStatsMessage,
} from "../utils/messages";
import { recordVideoIds } from "../utils/stats";

/** 기록 작업을 한 줄로 세웁니다. 동시에 들어온 기록이 서로 덮어쓰지 않도록 합니다. */
let queue: Promise<void> = Promise.resolve();

export default defineBackground(() => {
    // MV3 이벤트 페이지는 리스너를 동기적으로 등록해야 하므로 await 뒤에 등록하지 않습니다.
    browser.runtime.onMessage.addListener((message: unknown) => {
        if (!isRecordStatsMessage(message)) {
            return;
        }

        const { videoIds } = message;
        queue = queue
            .then(() => recordVideoIds(videoIds))
            .catch((error: unknown) => {
                console.error("Failed to record stats", error);
            });
    });

    // 리스너가 반환한 Promise가 응답으로 쓰임
    // 다른 메시지까지 응답하지 않도록 async 함수로 만들지 않음
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    browser.runtime.onMessage.addListener((message: unknown) => {
        if (isLookupVideosMessage(message)) {
            return lookupVideos(message.videoIds);
        }

        if (isCheckApiKeyMessage(message)) {
            return checkApiKey();
        }

        return undefined;
    });
});
