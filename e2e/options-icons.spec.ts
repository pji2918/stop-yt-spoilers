import { test, expect } from "./fixtures";

test("옵션 페이지의 아이콘에 mask-image가 적용됨", async ({
    context,
    extensionId,
}) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);

    // 서랍이 열렸는지 확인
    await expect(page.getByRole("link", { name: "차단 목록" })).toBeVisible();

    const icons = await page
        .locator('span[aria-hidden="true"]')
        .evaluateAll((elements) =>
            elements.map((element) => {
                const style = getComputedStyle(element);
                return {
                    maskImage: style.maskImage.slice(0, 120),
                    width: style.width,
                    height: style.height,
                    backgroundColor: style.backgroundColor,
                };
            }),
        );
    console.log(JSON.stringify(icons));

    const screenshotPath = test.info().outputPath("options.png");
    await page.screenshot({ path: screenshotPath, fullPage: true });
    await test
        .info()
        .attach("options", { path: screenshotPath, contentType: "image/png" });

    // 메뉴 버튼 아이콘 1개와 서랍 탭 아이콘 4개
    expect(icons).toHaveLength(5);
    for (const icon of icons) {
        expect(icon.maskImage).toMatch(/^url\(/);
        expect(icon.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
        expect(icon.backgroundColor).not.toBe("transparent");
    }
});
