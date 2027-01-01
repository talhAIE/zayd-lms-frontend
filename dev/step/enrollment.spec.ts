import { test, expect, type Page } from '@playwright/test';
import { mock } from './browser-fixture';
import { user } from './fixture';

const english = 'Please contact the school administration to enroll in the course, or reach out via WhatsApp at 0530531170.';
const arabic = 'يرجي التواصل مع ادارة المدرسة للالتحاق بالدورة او عبر واتساب على الرقم 0530531170';
const lockedName = 'STEP — enrollment required';

async function setup(page: Page, schoolCategory: string, grade: string | number | null, region = 'ROW', schoolName?: string) {
  const state = await mock(page);
  state.empty = true;
  await page.addInitScript(profile => {
    localStorage.setItem('AiTutorUser', JSON.stringify(profile));
  }, {...user, schoolCategory, grade, region, schoolName});
  return state;
}

for (const enrolled of [false, true]) {
  test(`Mawhoob Tech hides STEP with enrollment set to ${enrolled}`, async ({page}) => {
    const state = await setup(page, 'Saudi', '10', 'ROW', 'Mawhoob Tech School');
    state.empty = !enrolled;
    await page.goto('/student/step/courses/step');
    await expect(page).toHaveURL(/\/student\/courses$/);
    await expect(page.getByText('Existing English course', {exact:true})).toBeVisible();
    await expect(page.getByRole('button', {name: lockedName, exact:true})).toHaveCount(0);
    await expect(page.getByRole('link', {name:'Open STEP', exact:true})).toHaveCount(0);
    expect(state.requests.filter(request => request.path.startsWith('/step/'))).toEqual([]);
  });
}

for (const school of ['Saudi', 'American']) for (const grade of [10, 11, 12]) {
  test(`${school} grade ${grade} shows a clickable grey STEP card and exact bilingual notice`, async ({page}) => {
    await page.setViewportSize({width: school === 'Saudi' ? 390 : 1280, height: 844});
    const state = await setup(page, school, String(grade));
    await page.goto('/student/courses');
    const card = page.getByRole('button', {name: lockedName, exact:true});
    await expect(card).toBeEnabled();
    await expect(page.getByRole('article', {name:'STEP enrollment required card'})).toHaveClass(/bg-slate-50/);
    await expect(page.getByText('Existing English course', {exact:true})).toBeVisible();
    await expect(page.getByText('No curriculum courses available.', {exact:true})).toHaveCount(0);
    if (grade === 10) await page.screenshot({path:test.info().outputPath('locked-card.png'),fullPage:true});
    await card.click();
    const dialog = page.getByRole('dialog', {name:'STEP enrollment'});
    await expect(dialog.getByText(english, {exact:true})).toBeVisible();
    await expect(dialog.locator('p[lang="ar"]')).toHaveText(arabic);
    await expect(dialog.locator('p[lang="ar"]')).toHaveAttribute('dir','rtl');
    await expect(dialog.locator('bdi')).toHaveAttribute('dir','ltr');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (grade === 10) await page.screenshot({path:test.info().outputPath('enrollment-popup.png')});
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(card).toBeFocused();
    expect(state.requests.filter(request => request.path.startsWith('/step/') && request.method !== 'GET')).toEqual([]);
    await expect(page).toHaveURL(/\/student\/courses$/);
  });
}

test('server school exclusion hides the preview if the saved profile lacks a school name', async ({page}) => {
  await setup(page, 'Saudi', '10');
  await page.route('**/api/v1/step/courses', route => route.fulfill({
    json: {status: true, data: {courses: [], enrollmentPreviewAllowed: false}},
  }));
  await page.goto('/student/courses');
  await expect(page.getByText('Existing English course', {exact:true})).toBeVisible();
  await expect(page.getByText('Loading courses...', {exact:true})).toHaveCount(0);
  await expect(page.getByRole('button', {name: lockedName, exact:true})).toHaveCount(0);
});

test('American 2025 and grade label formatting support keyboard opening', async ({page}) => {
  await setup(page, ' American-2025 ', 'Grade 11');
  await page.goto('/student/courses');
  const card=page.getByRole('button',{name:lockedName,exact:true});
  await card.focus();await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog',{name:'STEP enrollment'})).toBeVisible();
  await page.getByRole('button',{name:'Close / إغلاق',exact:true}).click();
  await expect(card).toBeFocused();
});

for (const [school, grade] of [['Saudi','9'],['American','8'],['Saudi','13'],['American',null],['British','10'],['qa-testing','12'],['American','10abc']]) {
  test(`unenrolled ${school}/${grade} keeps STEP hidden`,async ({page}) => {
    await setup(page, school!, grade);
    await page.goto('/student/courses');
    await expect(page.getByText('Existing English course',{exact:true})).toBeVisible();
    await expect(page.getByText('Loading courses...', {exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:lockedName,exact:true})).toHaveCount(0);
    await expect(page.getByRole('link',{name:'Open STEP',exact:true})).toHaveCount(0);
  });
}

test('existing enrolled students keep normal course access regardless of preview eligibility',async ({page}) => {
  const state=await setup(page,'qa-testing',null);state.empty=false;
  await page.goto('/student/courses');
  await expect(page.getByRole('button',{name:lockedName,exact:true})).toHaveCount(0);
  await page.getByRole('link',{name:'Open STEP',exact:true}).click();
  await expect(page).toHaveURL(/\/student\/step\/courses\/step$/);
  await expect(page.getByRole('heading',{name:'Choose a section'})).toBeVisible();
});

test('enrolled grade 10 students are not downgraded to the locked card',async ({page}) => {
  const state=await setup(page,'Saudi','10');state.empty=false;
  await page.goto('/student/courses');
  await expect(page.getByRole('link',{name:'Open STEP',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:lockedName,exact:true})).toHaveCount(0);
});

test('disabled STEP still offers the enrollment notice without learning access',async ({page}) => {
  const state=await setup(page,'American','12');state.discovery=404;
  await page.goto('/student/courses');
  await page.getByRole('button',{name:lockedName,exact:true}).click();
  await expect(page.getByRole('dialog',{name:'STEP enrollment'})).toBeVisible();
  expect(state.created).toBe(0);
});

test('Saudi-region students can see the preview when learning storage is unprovisioned',async ({page}) => {
  const state=await setup(page,'Saudi','11','SAUDI');state.discovery=503;
  await page.goto('/student/courses');
  await expect(page.getByRole('button',{name:lockedName,exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Open STEP',exact:true})).toHaveCount(0);
});

test('ROW service failures show retry instead of claiming the student is unenrolled',async ({page}) => {
  const state=await setup(page,'American','10');state.discovery=503;
  await page.goto('/student/courses');
  await expect(page.getByRole('button',{name:'Retry loading STEP'})).toBeVisible();
  await expect(page.getByRole('button',{name:lockedName,exact:true})).toHaveCount(0);
});

test('account replacement closes the enrollment dialog and removes the old card',async ({page}) => {
  await setup(page,'Saudi','12');
  await page.goto('/student/courses');
  await page.getByRole('button',{name:lockedName,exact:true}).click();
  await page.evaluate(() => {
    localStorage.setItem('AiTutorUser',JSON.stringify({id:'other-student',username:'other.synthetic',role:'student',region:'ROW',grade:'9',schoolCategory:'Saudi'}));
    window.dispatchEvent(new StorageEvent('storage',{key:'AiTutorUser'}));
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button',{name:lockedName,exact:true})).toHaveCount(0);
});
