/** Presentation eligibility only. STEP enrollment and content access stay server-owned. */
export function stepEnrollmentPreviewEligible(user: {
  role?: unknown;
  grade?: unknown;
  schoolCategory?: unknown;
} | null | undefined): boolean {
  if (typeof user?.role !== 'string' || user.role.toLowerCase() !== 'student') return false;
  if (typeof user.schoolCategory !== 'string' ||
      !['saudi', 'american', 'american-2025'].includes(user.schoolCategory.trim().toLowerCase())) return false;
  const grade = String(user.grade ?? '').trim().replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660));
  return /^(?:grade\s*)?(10|11|12)$/i.test(grade);
}

export const STEP_ENROLLMENT_MESSAGE_EN = 'Please contact the school administration to enroll in the course, or reach out via WhatsApp at 0530531170.';
export const STEP_ENROLLMENT_MESSAGE_AR = 'يرجي التواصل مع ادارة المدرسة للالتحاق بالدورة او عبر واتساب على الرقم 0530531170';
