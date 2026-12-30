import React from 'react';

interface PrivacyPolicyPageProps {
  onBack: () => void;
}

const POLICY_SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'You can browse, search, and explore software listings on Najib Razzak Software Marketplace without creating an account. Personal preferences such as your chosen theme mode (Light, Dark, or Auto), bookmarked apps, and in-app rating are stored locally on your own device using browser storage and are not uploaded to us.',
  },
  {
    title: '2. Advertising & Google AdSense',
    body: 'We use third-party advertising services, including Google AdSense, to display ads and keep the marketplace free. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this site or other websites. You may opt out of personalized advertising at any time by visiting Google Ad Settings.',
  },
  {
    title: '3. Cookies & Local Storage',
    body: 'We use essential local storage and service worker caching so the app loads quickly, remembers your theme and saved apps, and remains accessible during poor or offline connections. You can clear cookies and site data at any time through your browser settings.',
  },
  {
    title: '4. External Links & Embedded Videos',
    body: 'App detail pages may link to external sources such as the Google Play Store or third-party download hosts, and may include embedded YouTube tutorial videos. Those external platforms operate under their own privacy policies and terms, which we encourage you to review before installing software or sharing information.',
  },
  {
    title: '5. Security & Data Retention',
    body: 'We take reasonable technical precautions to keep our catalog and services secure. Because visitor preferences stay in your browser local storage, you retain full control over removing them by clearing your browser data or removing saved items inside the app.',
  },
  {
    title: "6. Children's Privacy",
    body: 'This marketplace is designed for a general audience and does not knowingly collect personal information from children under the age of 13. If you believe a child has submitted personal data through email or another channel, please contact us so we can remove it promptly.',
  },
  {
    title: '7. Updates & Contact',
    body: 'We may update this Privacy Policy periodically to reflect new features or advertising disclosures. Changes take effect as soon as they are posted on this page. For privacy questions or requests, email us at najibrazakh113@gmail.com.',
  },
];

const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onBack }) => {
  return (
    <article className="w-full max-w-3xl animate-entry pb-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 mb-6 text-sm font-bold text-slate-600 dark:text-white/55 hover:text-slate-900 dark:hover:text-white transition-colors group"
      >
        <span className="material-symbols-outlined text-lg group-hover:-translate-x-0.5 transition-transform">
          arrow_back
        </span>
        Back to Settings
      </button>

      <div className="mb-6">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white mb-2">
          Privacy Policy
        </h1>
        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-white/45">
          Last updated: December 30, 2026
        </p>
      </div>

      <div className="liquid-glass rounded-[1.75rem] p-5 sm:p-8 flex flex-col gap-6">
        <p className="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-white/75">
          Your privacy matters to us. This Privacy Policy explains how{' '}
          <strong className="text-slate-900 dark:text-white">
            Najib Razzak Software Marketplace
          </strong>{' '}
          handles information when you visit our website or install it as a Progressive Web App.
        </p>

        <div className="divide-y divide-slate-900/10 dark:divide-white/10">
          {POLICY_SECTIONS.map((section) => (
            <section key={section.title} className="py-5 first:pt-2 last:pb-1">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mb-2">
                {section.title}
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-white/70">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-500 dark:text-white/45">
            Questions about this policy?
          </span>
          <a
            href="mailto:najibrazakh113@gmail.com"
            className="text-sm font-bold text-sky-600 dark:text-ios-cyan hover:underline"
          >
            najibrazakh113@gmail.com
          </a>
        </div>
      </div>
    </article>
  );
};

export default PrivacyPolicyPage;
