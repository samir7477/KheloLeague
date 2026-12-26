import { FileText } from "lucide-react";
import StaticPageShell from "@/components/content/StaticPageShell";
import { footerContact } from "@/components/layout/nav-links";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "Terms and Conditions",
  description: "Read the terms that apply when you use the Khelo League platform.",
};

const sections = [
  {
    title: "Using Khelo League",
    body: "By browsing Khelo League, creating an account or posting an event, you agree to these terms. You must provide accurate information when registering and keep your login details confidential. You are responsible for activity that happens under your account.",
  },
  {
    title: "Accounts and verification",
    body: "New accounts must be verified with the one-time code sent to your email address. Public registration creates a standard user account. Accounts that are pending verification, suspended or otherwise restricted may not be able to sign in or use protected features. Attempting to access another person's account or bypass platform safeguards is not permitted.",
  },
  {
    title: "Posting events",
    body: "You may post events that you are authorised to publish. Event details must be accurate and must not be misleading, unlawful, harmful, abusive, discriminatory or infringing on the rights of others. You must have permission to upload any poster or image you submit. You remain responsible for the content of your listing and for honouring the information you share with attendees.",
  },
  {
    title: "Review and moderation",
    body: "New and edited events are reviewed by administrators before they appear publicly. We may approve, reject, edit or remove any event, and may restrict accounts, when content or conduct appears to break these terms or our community standards. Approval does not mean we endorse an event or verify every claim made by an organiser.",
  },
  {
    title: "Reporting and enforcement",
    body: "Signed-in users can report events they believe are inappropriate or inaccurate. Reports are reviewed by our team, and repeated or serious violations may result in content removal or account suspension. You agree not to submit false or abusive reports.",
  },
  {
    title: "Event lifecycle",
    body: "Approved events remain visible while upcoming, on the event day and for up to 15 calendar days afterwards. After that window, events and unreferenced posters may be removed automatically. You may edit or delete your own events from your dashboard at any time.",
  },
  {
    title: "Content and intellectual property",
    body: "Khelo League's branding, design and platform content belong to us or our licensors. When you submit event details or images, you confirm you have the right to share them and grant us permission to display and process them to operate the platform, including resizing or optimising uploaded images for display.",
  },
  {
    title: "Third-party services",
    body: "We use third-party providers for image hosting and email delivery. Their services may be subject to their own terms and policies. We are not responsible for external websites or resources that may be linked from event listings.",
  },
  {
    title: "Disclaimers and limitation",
    body: "Khelo League is provided on an as-is and as-available basis. We do not guarantee that the platform will be uninterrupted or error-free, or that event information is complete or accurate. To the extent permitted by law, Khelo League is not liable for indirect or consequential losses arising from your use of the platform or attendance at any listed event.",
  },
  {
    title: "Changes to these terms",
    body: "We may update these terms to reflect changes to the platform or legal requirements. Updated terms take effect when published on this page. Continued use of Khelo League after an update means you accept the revised terms.",
  },
];

export default function TermsAndConditionsPage() {
  return (
    <StaticPageShell
      eyebrow="Legal"
      title="Terms and Conditions"
      description="Please read these terms carefully before using Khelo League. They govern your use of the platform and the events you share."
      icon={FileText}
    >
      <Card padding="md" variant="muted" className="mb-8">
        <p className="text-sm text-muted">
          <span className="font-semibold text-midnight">Last updated:</span> December 26, 2026
        </p>
      </Card>

      <div className="space-y-8">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-semibold tracking-tight text-midnight">
              {section.title}
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">{section.body}</p>
          </section>
        ))}
      </div>

      <Card padding="lg" className="mt-10">
        <h2 className="text-lg font-semibold text-midnight">Questions about these terms</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Contact us at{" "}
          <a
            href={`mailto:${footerContact.email}`}
            className="break-all font-medium text-blue hover:text-blue-hover"
          >
            {footerContact.email}
          </a>{" "}
          if you have any questions about these terms.
        </p>
      </Card>
    </StaticPageShell>
  );
}
