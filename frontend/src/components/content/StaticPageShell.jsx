import Container from "@/components/ui/Container";
import Section from "@/components/ui/Section";

const dotPatternStyle = {
  backgroundImage: "radial-gradient(circle, rgba(16, 24, 40, 0.08) 1px, transparent 1px)",
  backgroundSize: "24px 24px",
};

/**
 * Shared hero + content layout for informational and legal pages.
 */
export default function StaticPageShell({
  eyebrow,
  title,
  description,
  icon: Icon,
  wide = false,
  children,
}) {
  return (
    <div>
      <section
        className="relative overflow-hidden border-b border-border bg-surface"
        aria-labelledby="page-heading"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute inset-0 opacity-60" style={dotPatternStyle} />
          <div className="absolute -right-24 -top-24 size-72 rounded-full bg-blue/10 blur-3xl" />
          <div className="absolute -bottom-28 left-1/4 size-64 rounded-full bg-orange/10 blur-3xl" />
        </div>

        <Container className="relative py-14 sm:py-20">
          <div className="max-w-3xl">
            {Icon ? (
              <span className="mb-5 inline-flex size-12 items-center justify-center rounded-2xl bg-blue-tint text-blue-hover">
                <Icon className="size-6" aria-hidden="true" />
              </span>
            ) : null}
            {eyebrow ? (
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue">
                {eyebrow}
              </p>
            ) : null}
            <h1
              id="page-heading"
              className="mt-3 text-3xl font-bold tracking-tight text-midnight sm:text-4xl lg:text-5xl"
            >
              {title}
            </h1>
            {description ? (
              <p className="mt-4 max-w-2xl text-base leading-7 text-muted sm:text-lg">
                {description}
              </p>
            ) : null}
          </div>
        </Container>
      </section>

      <Section spacing="md">
        <div className={wide ? "mx-auto max-w-5xl" : "mx-auto max-w-4xl"}>{children}</div>
      </Section>
    </div>
  );
}
