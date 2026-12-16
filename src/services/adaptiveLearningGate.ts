/** No requests/storage effects while disabled. Backend remains authoritative. */
export const adaptiveLearningEnabled = () => import.meta.env.VITE_LMS_ENABLE_ADAPTIVE_LEARNING === 'true';
