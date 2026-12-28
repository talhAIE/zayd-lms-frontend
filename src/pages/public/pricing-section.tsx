import { ArrowLeft, Check, Crown } from "lucide-react";
import pricingMascot from "@/assets/landing-page/pricing-mascot-reference.png";
import { landingPricingPlans } from "./landing-content";
import "./pricing-section.css";

// https://commons.wikimedia.org/wiki/File:Saudi_Riyal_Symbol.svg
function RiyalIcon() {
  return (
    <svg className="pricing-card__riyal" viewBox="0 0 1124.14 1256.39" fill="currentColor" aria-hidden="true">
      <path d="M699.62,1113.02h0c-20.06,44.48-33.32,92.75-38.4,143.37l424.51-90.24c20.06-44.47,33.31-92.75,38.4-143.37l-424.51,90.24Z" />
      <path d="M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4l424.53-90.28Z" />
    </svg>
  );
}

export default function PricingSection() {
  return (
    <section id="pricing" className="pricing" dir="rtl" lang="ar" aria-labelledby="pricing-heading">
      <div className="pricing__container">
        <div className="pricing__header">
          <span className="pricing__eyebrow">عرض لفترة محدودة</span>
          <h2 id="pricing-heading" className="pricing__heading">اختر التجربة <span>المناسبة</span></h2>
          <p className="pricing__description">خصم يصل إلى <strong><bdi dir="ltr">50%</bdi></strong> حاليًا على الباقات الثلاث للأفراد.</p>
        </div>
        <div className="pricing__plans">
          {landingPricingPlans.map((plan) => (
            <article key={plan.id} className={`pricing-card${plan.featured ? " pricing-card--featured" : ""}`} aria-label={plan.name}>
              {plan.featured && <>
                <div className="pricing-card__mascot" aria-hidden="true"><img src={pricingMascot} alt="" width={304} height={150} /></div>
                <span className="pricing-card__recommendation"><Crown aria-hidden="true" /> الأفضل قيمة</span>
              </>}
              <h3 className="pricing-card__name"><bdi>{plan.name}</bdi></h3>
              <p className="pricing-card__description">{plan.description}</p>
              <del className="pricing-card__original-price" dir="ltr" aria-label={`السعر السابق: ${plan.originalPrice} ريال سعودي`}>
                <RiyalIcon />
                <bdi dir="ltr">{plan.originalPrice}</bdi>
              </del>
              <div className="pricing-card__price">
                <strong><bdi dir="ltr">{plan.price}</bdi></strong>
                <span className="pricing-card__billing">
                  <RiyalIcon />
                  <span className="sr-only">ريال سعودي</span>
                  <span className="pricing-card__period">/ سنة</span>
                </span>
              </div>
              <span className="pricing-card__discount">
                <svg className="pricing-card__discount-rays pricing-card__discount-rays--right" viewBox="0 0 20 40" fill="none" aria-hidden="true"><path d="M3 20h9M6 7l7 6M6 33l7-6" /></svg>
                خصم <bdi dir="ltr">{plan.discountPercent}%</bdi>
                <svg className="pricing-card__discount-rays pricing-card__discount-rays--left" viewBox="0 0 20 40" fill="none" aria-hidden="true"><path d="M3 20h9M6 7l7 6M6 33l7-6" /></svg>
              </span>
              <ul className="pricing-card__features">
                {plan.features.map((feature) => (
                  <li key={feature}><span className="pricing-card__check"><Check aria-hidden="true" /></span><span>{feature}</span></li>
                ))}
              </ul>
              <a href="/auth/register" className="pricing-card__action">
                <span>{plan.action}</span><span className="pricing-card__arrow"><ArrowLeft aria-hidden="true" /></span>
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
