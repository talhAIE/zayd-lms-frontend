import { ArrowLeft, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import "./step-landing-entry.css";

export default function StepLandingEntry() {
  return (
    <aside className="landing-step-entry" aria-label="واحة STEP من زيد">
      <div className="landing-step-entry__inner">
        <div className="landing-step-entry__copy">
          <span className="landing-step-entry__badge"><Sparkles aria-hidden="true" /> جديد من زيد</span>
          <p>تستعد لاختبار <bdi lang="en" dir="ltr">STEP</bdi>؟ <strong>ابدأ بخطة واضحة، وافهم كل إجابة.</strong></p>
        </div>
        <Link to="/step" className="landing-step-entry__link">
          <span>اكتشف واحة <bdi lang="en" dir="ltr">STEP</bdi></span>
          <ArrowLeft aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
