import Section from "@/components/ui/Section";
import EventCard from "./EventCard";

export default function EventSection({
  id,
  title,
  description,
  icon: Icon,
  tone = "default",
  events,
}) {
  return (
    <Section
      id={id}
      tone={tone}
      spacing="md"
      className="scroll-mt-20"
      aria-labelledby={`${id}-heading`}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-tint text-blue-hover">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2
            id={`${id}-heading`}
            className="text-2xl font-bold tracking-tight text-midnight sm:text-3xl"
          >
            {title}
          </h2>
        </div>
      </div>

      <p className="mt-3 max-w-2xl text-base leading-7 text-muted">{description}</p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </div>
    </Section>
  );
}
