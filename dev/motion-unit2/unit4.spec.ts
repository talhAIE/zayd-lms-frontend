import { test, expect } from "@playwright/test";
import { fixture, read } from "./fixtures";

const unit = "/student/science/spark-science/unit-4";
test("Module 4 has the supplied lesson cards, embedded PhET and new-tab Kahoot", async ({
  page,
}) => {
  await fixture(page, 4);
  await page
    .context()
    .route("https://create.kahoot.it/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<h1>Kahoot activity fixture</h1>",
      }),
    );
  await page.route("https://phet.colorado.edu/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<button>Energy simulation</button>",
    }),
  );
  for (const [lesson, count] of [
    [1, 3],
    [2, 3],
    [3, 2],
  ]) {
    await page.goto(`${unit}/activities/lesson-${lesson}`);
    await expect(
      page.getByRole("link", {
        name: /Interactive Lesson|Lesson Quiz|Lesson Kahoot|PhET:/,
      }),
    ).toHaveCount(count);
  }
  await page.goto(`${unit}/activities/lesson-2-phet`);
  await expect(page.locator("iframe")).toHaveAttribute(
    "src",
    "https://phet.colorado.edu/sims/html/energy-forms-and-changes/latest/energy-forms-and-changes_en.html",
  );
  await expect(
    page
      .frameLocator("iframe")
      .getByRole("button", { name: "Energy simulation" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Complete and return", exact: true })
    .click();
  await expect(page).toHaveURL(`${unit}/activities/lesson-2`);
  const external = read("work-energy-unit4-v1/external.json");
  for (const key of ["lesson-1-kahoot", "unit-kahoot"]) {
    await page.goto(`${unit}/activities/${key}`);
    const link = page.getByRole("link", {
      name: "Open Kahoot in a new tab",
      exact: true,
    });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(link).toHaveAttribute(
      "href",
      external.activities.find((a: any) => a.key === key).url,
    );
    await expect(page.locator("iframe")).toHaveCount(0);
    const popupPromise = page.waitForEvent("popup");
    await link.click();
    const popup = await popupPromise;
    await expect(popup).toHaveURL(
      external.activities.find((a: any) => a.key === key).url,
    );
    await popup.close();
    await page
      .getByRole("button", { name: "Complete and return", exact: true })
      .click();
    await expect(page).toHaveURL(
      key.startsWith("lesson") ? `${unit}/activities/lesson-1` : unit,
    );
  }
  await page.goto(`${unit}/activities/module-review`);
  await expect(
    page.getByRole("heading", { name: "Module Overview", exact: true }),
  ).toBeVisible();
  await expect(page.locator("iframe")).toBeVisible();
  await expect(
    page.getByText("When you finish, save this activity and return to Unit 4."),
  ).toBeVisible();
});

test("course chooser retains earlier units and opens Module 4", async ({
  page,
}) => {
  await fixture(page, 4);
  await page.route("**/spark-science/course", (route) =>
    route.fulfill({
      json: {
        status: true,
        data: {
          available: true,
          course: {
            key: "spark-science-motion",
            title: "Spark Science",
            description: "American Grade 9 Science",
            progressPct: 0,
            completedUnits: 0,
            completedActivities: 0,
            totalActivities: 38,
            units: [
              {
                unitNumber: 2,
                unitKey: "motion-unit-1",
                unitTitle: "Unit 2: Motion",
                progressPct: 0,
                status: "not_started",
                totalActivities: 12,
              },
              {
                unitNumber: 3,
                unitKey: "forces-unit-3",
                unitTitle: "Unit 3: Forces and Newton's Laws",
                progressPct: 0,
                status: "not_started",
                totalActivities: 14,
              },
              {
                unitNumber: 4,
                unitKey: "work-energy-unit-4",
                unitTitle: "Unit 4: Work and Energy",
                progressPct: 0,
                status: "not_started",
                totalActivities: 12,
              },
            ],
          },
        },
      },
    }),
  );
  await page.goto("/student/science/spark-science");
  await expect(
    page.getByRole("link", { name: /Unit 2: Motion/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Unit 3: Forces/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Unit 4: Work and Energy/ }).click();
  await expect(
    page.getByRole("heading", { name: "Unit 4: Work and Energy", exact: true }),
  ).toBeVisible();
});

for (const width of [1440, 390])
  test(`all Module 4 question formats save, check, resume and complete at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 900 });
    const state = await fixture(page, 4);
    page.on("dialog", (dialog) => dialog.accept());
    for (const quizKey of ["lesson-1", "lesson-2", "lesson-3", "unit"]) {
      const quiz = read(`work-energy-quizzes-v1/learner/${quizKey}.json`);
      await page.goto(
        `${unit}/activities/${quizKey === "unit" ? "unit-quiz" : quizKey + "-quiz"}`,
      );
      await expect(
        page.getByRole("heading", { name: quiz.title, exact: true }),
      ).toBeVisible();
      for (const q of quiz.questions) {
        await page
          .getByRole("button", { name: q.sourceLabel, exact: true })
          .click();
        if (q.componentType === "mcq")
          await page.getByRole("radio").first().check();
        else if (q.componentType === "multi_select") {
          await page.getByRole("checkbox").nth(2).check();
          await page.getByRole("checkbox").nth(4).check();
          state.loseNextCheck();
        } else if (q.componentType === "categorization") {
          const categories = page.locator("fieldset fieldset");
          await categories.nth(0).getByRole("checkbox").nth(0).check();
          await categories.nth(0).getByRole("checkbox").nth(4).check();
          await categories.nth(1).getByRole("checkbox").nth(2).check();
        } else if (q.componentType === "matching") {
          for (let i = 0; i < q.leftItems.length; i++)
            await page
              .getByRole("combobox")
              .nth(i)
              .selectOption({ index: i + 1 });
        } else if (q.componentType === "open_input")
          await page
            .getByRole("textbox")
            .fill("Scientific explanation with reasoning and units.");
        else {
          await expect(page.getByRole("textbox")).toHaveCount(q.fields.length);
          for (let i = 0; i < q.fields.length; i++)
            await page
              .getByRole("textbox")
              .nth(i)
              .fill(
                q.componentType === "cloze"
                  ? "the lower"
                  : q.fields[i].inputType === "text"
                    ? "thermal"
                    : "1",
              );
        }
        if (q.componentType === "cloze")
          await expect(page.getByRole("textbox")).toHaveAttribute(
            "inputmode",
            "text",
          );
        await page
          .getByRole("button", { name: "Check Answer", exact: true })
          .click();
        await expect(
          page.getByRole("heading", { name: "Correct", exact: true }),
        ).toBeVisible();
        for (const control of await page
          .locator("fieldset input, fieldset textarea, fieldset select")
          .all())
          await expect(control).toBeDisabled();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
      }
      await page.reload();
      await expect(
        page.getByRole("button", { name: "Submit quiz", exact: true }),
      ).toBeEnabled();
      await page
        .getByRole("button", { name: "Submit quiz", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Quiz completed", exact: true }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole("heading", { name: "Quiz completed", exact: true }),
      ).toBeVisible();
    }
    expect(state.complete.size).toBe(4);
  });
