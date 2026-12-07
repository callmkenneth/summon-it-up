import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell, Panel } from "@/components/layout";

const EMAIL = "callmkenneth@gmail.com";

const FAQ: [string, string][] = [
  ["How do I create my first event?", "Tap Start an event, fill in the basics and the guest list, and you'll get a link to share in about a minute."],
  ["Can I edit my event after sharing it?", "Yes. Your manage link lets you edit details, remove guests, and cancel the event."],
  ["What happens when my event is full?", "New guests can join a waitlist. When you remove someone who was going, the first person on the waitlist moves in."],
];

const Contact = () => (
  <PageShell className="px-4 py-6 md:py-12">
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="font-bungee text-[28px] leading-tight md:text-[34px]">Get in touch</h1>
      <Panel>
        <p className="text-[15px] text-muted-foreground">Questions, feedback, or something broken? Email us and we'll usually reply within two business days.</p>
        <Button asChild className="w-fit">
          <a href={`mailto:${EMAIL}`}>
            <Mail aria-hidden /> {EMAIL}
          </a>
        </Button>
      </Panel>
      <Panel className="gap-5">
        <h2 className="text-[17px] font-bold">Common questions</h2>
        {FAQ.map(([q, a]) => (
          <div key={q}>
            <h3 className="text-[15px] font-semibold">{q}</h3>
            <p className="text-[15px] text-muted-foreground">{a}</p>
          </div>
        ))}
      </Panel>
    </div>
  </PageShell>
);

export default Contact;
