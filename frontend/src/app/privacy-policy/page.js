import { ShieldCheck } from "lucide-react";
import StaticPageShell from "@/components/content/StaticPageShell";
import { footerContact } from "@/components/layout/nav-links";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "Privacy Policy",
  description: "Learn how Khelo League collects, uses and protects your information.",
};

const sections = [
  {
    title: "Information we collect",
    body: "When you create an account, we collect your full name and email address, along with your password stored only as a secure hash. If you choose to add one, we also store an optional phone number on your profile. When you post an event, we store the details you provide, including the event title, description, date, venue, location, organiser name, contact number, optional entry fee and map location, and any poster image you upload. If you upload a profile picture, we store that image too.",
  },
  {
    title: "How we use your information",
    body: "We use your account information to provide sign-in, email verification, profile management and access to your dashboard. Event details and poster images are used to display published events to visitors. Contact details on an event are shown publicly so people can reach the organiser. We also use information to moderate submissions, review reports and keep the platform secure.",
  },
  {
    title: "Cookies and authentication",
    body: "When you sign in, we set a secure authentication cookie that keeps you signed in. We use this cookie to recognise your session and protect pages such as your dashboard and admin tools. We do not use advertising cookies or sell your personal information.",
  },
  {
    title: "Image storage",
    body: "Event posters and profile pictures are uploaded to our image hosting provider, Cloudinary. We keep a private reference to uploaded images so we can safely replace or remove them when you update your content or delete an event.",
  },
  {
    title: "Public visibility",
    body: "Published events are publicly visible. This includes the event details and the organiser name and contact number you provide. Your email address, password, account role and private upload references are not shown on public event pages.",
  },
  {
    title: "Data retention and deletion",
    body: "Events remain listed through the event date and the next 3 complete calendar days, and are automatically removed on the 4th calendar day after the event date, together with associated posters that are no longer referenced. You can delete events you own from your dashboard at any time. You can also update your profile details and remove your profile picture from profile settings.",
  },
  {
    title: "Security",
    body: "We use industry-standard practices to protect your information, including hashed passwords, HTTP-only cookies, backend access controls and validation of uploaded files. No method of transmission or storage is completely secure, so please use a strong password and keep your account details private.",
  },
  {
    title: "Your choices",
    body: "You can review and update your profile details, delete your events and contact us with any privacy questions. If you believe your information has been handled incorrectly, please reach out using the contact details below so we can investigate.",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <StaticPageShell
      eyebrow="Legal"
      title="Privacy Policy"
      description="This policy explains what information Khelo League collects, how it is used and the choices you have."
      icon={ShieldCheck}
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
        <h2 className="text-lg font-semibold text-midnight">Contact us about privacy</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Questions about this policy or your personal information can be sent to{" "}
          <a
            href={`mailto:${footerContact.email}`}
            className="break-all font-medium text-blue hover:text-blue-hover"
          >
            {footerContact.email}
          </a>
          .
        </p>
      </Card>
    </StaticPageShell>
  );
}
