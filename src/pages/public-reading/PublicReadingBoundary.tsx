import { Component, type ReactNode } from "react";
/** Saved server progress survives a failed render, including external DOM edits. */
export class PublicReadingBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="prd notranslate" lang="ar" dir="rtl" translate="no">
        <div className="prd-wrap">
          <section className="prd-card" role="alert">
            <h1>تعذر عرض الصفحة</h1>
            <p>
              أعد تحميل الصفحة لاستعادة التقدم المحفوظ أو التقرير. لا تحتاج إلى
              إعادة الدرس.
            </p>
            <button
              className="prd-primary"
              type="button"
              onClick={() => window.location.reload()}
            >
              استعادة الصفحة
            </button>
          </section>
        </div>
      </main>
    );
  }
}
