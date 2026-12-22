import { ArrowRight, MapPin, Search, Sparkles } from "lucide-react";
import Button from "@/components/ui/Button";
import Section from "@/components/ui/Section";

const inputStyles =
  "h-12 w-full rounded-xl border border-border bg-light/70 pl-11 pr-4 text-sm text-midnight placeholder:text-muted/80 transition-all duration-200 hover:border-border-strong focus:border-blue focus:bg-surface focus:outline-none focus:ring-2 focus:ring-blue/20";

const dotPatternStyle = {
  backgroundImage: "radial-gradient(circle, rgba(16, 24, 40, 0.08) 1px, transparent 1px)",
  backgroundSize: "24px 24px",
};

export default function Hero({ values, onChange, onSubmit }) {
  return (
    <Section
      spacing="lg"
      className="relative overflow-hidden"
      aria-labelledby="hero-heading"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 opacity-70" style={dotPatternStyle} />
        <div className="absolute -right-20 -top-24 size-80 rounded-full bg-blue/10 blur-3xl" />
        <div className="absolute -left-20 top-1/2 size-72 rounded-full bg-orange/10 blur-3xl" />
      </div>

      <div className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
          <Sparkles className="size-4" aria-hidden="true" />
          Khelo League
        </span>

        <h1
          id="hero-heading"
          className="mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-balance text-midnight sm:text-5xl lg:text-6xl"
        >
          Discover What&apos;s <span className="text-blue">Happening</span> Around You
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-7 text-muted sm:text-lg">
          Find upcoming events in your village, town and city.
        </p>

        <form
          onSubmit={onSubmit}
          role="search"
          aria-label="Search events"
          className="mt-8 w-full rounded-2xl border border-border bg-surface p-3 text-left shadow-card sm:p-4"
        >
          <div className="grid gap-3 lg:grid-cols-[1.1fr_1fr_auto]">
            <div>
              <label htmlFor="event-name" className="sr-only">
                Search by event name
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="event-name"
                  name="event"
                  type="search"
                  value={values.query}
                  onChange={onChange("query")}
                  placeholder="Search by event name"
                  autoComplete="off"
                  className={inputStyles}
                />
              </div>
            </div>

            <div>
              <label htmlFor="event-location" className="sr-only">
                Search by location
              </label>
              <div className="relative">
                <MapPin
                  className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="event-location"
                  name="location"
                  type="search"
                  value={values.location}
                  onChange={onChange("location")}
                  placeholder="Village, town or city"
                  autoComplete="off"
                  className={inputStyles}
                />
              </div>
            </div>

            <Button type="submit" size="lg" className="h-12 w-full px-6 lg:w-auto">
              Explore Events
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
      </div>
    </Section>
  );
}
