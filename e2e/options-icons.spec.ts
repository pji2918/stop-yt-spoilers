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
                    maskImage: (style.maskImage || style.webkitMaskImage).slice(
                        0,
                        120,
                    ),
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

    // 서랍의 "실" 임시 글자 span은 mask-image가 없으므로 제외
    const masked = icons.filter(
        (icon) => icon.maskImage !== "none" && icon.maskImage !== "",
    );
    expect(masked.length).toBeGreaterThanOrEqual(4);
    for (const icon of masked) {
        expect(icon.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
        expect(icon.backgroundColor).not.toBe("transparent");
    }
});
