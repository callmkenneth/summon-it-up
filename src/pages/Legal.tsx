import { Link } from "react-router-dom";
import { PageShell, Panel } from "@/components/layout";

type Section = [heading: string, body: React.ReactNode];

const ask = (topic: string) => (
  <>
    Questions about {topic}? <Link to="/contact" className="font-semibold text-primary hover:underline">Get in touch</Link>.
  </>
);

const PAGES: Record<"privacy" | "terms" | "cookies", { title: string; sections: Section[] }> = {
  privacy: {
    title: "Privacy policy",
    sections: [
      ["Information we collect", "We collect what you give us when you create an event, RSVP to one, or contact us."],
      ["How we use it", "We use it to run Summons: showing your event, keeping the guest list, and sending the emails you ask for."],
      ["Analytics", "We use Umami to count visits anonymously. It sets no cookies, and we strip event links and private manage links before anything is recorded."],
      ["Sharing", "We don't sell or trade your personal information. Your name appears on the guest list, which anyone with the invite link can see. Only the host sees your email."],
      ["Messages from your host", "If you add your email when you RSVP, your host can email you about the event through Summons. Every message has a link to stop them."],
      ["Guest photos", "Adding a photo to your RSVP is optional. It appears next to your name to anyone with the invite link. We shrink it on your device first, which also strips details such as location. You can remove or replace it from the same browser you RSVP'd with, and the host can remove it. Photos stop showing 30 days after the event and are then deleted from our storage."],
      ["Contact", ask("this policy")],
    ],
  },
  terms: {
    title: "Terms of service",
    sections: [
      ["Using Summons", "By using Summons you agree to these terms."],
      ["Personal use", "Summons is for planning personal events. Don't use it to spam people or collect their information."],
      ["No warranty", "Summons is provided as is, without warranties of any kind."],
      ["Contact", ask("these terms")],
    ],
  },
  cookies: {
    title: "Cookie policy",
    sections: [
      ["What cookies are", "Small text files a website stores on your device."],
      ["How we use them", "To keep the site working and remember your preferences."],
      ["Managing them", "You can block or clear cookies in your browser settings. Some parts of the site may stop working if you do."],
      ["Contact", ask("cookies")],
    ],
  },
};

export default function Legal({ page }: { page: keyof typeof PAGES }) {
  const { title, sections } = PAGES[page];
  return (
    <PageShell className="px-4 py-6 md:py-12">
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <h1 className="font-bungee text-[28px] leading-tight md:text-[34px]">{title}</h1>
        <Panel className="gap-6">
          {sections.map(([heading, body]) => (
            <section key={heading}>
              <h2 className="mb-1 text-[17px] font-bold">{heading}</h2>
              <p className="text-[15px] leading-relaxed text-muted-foreground">{body}</p>
            </section>
          ))}
        </Panel>
      </div>
    </PageShell>
  );
}
