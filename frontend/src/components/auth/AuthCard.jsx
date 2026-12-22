import Card from "@/components/ui/Card";
import Container from "@/components/ui/Container";
import Section from "@/components/ui/Section";

export default function AuthCard({ icon: Icon, title, description, children, footer }) {
  return (
    <Section spacing="lg" className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -right-24 -top-24 size-72 rounded-full bg-blue/10 blur-3xl" />
        <div className="absolute -left-24 bottom-0 size-64 rounded-full bg-orange/10 blur-3xl" />
      </div>

      <Container size="sm" className="relative">
        <div className="mx-auto w-full max-w-md">
          <Card padding="lg">
            <div className="flex flex-col items-center text-center">
              {Icon ? (
                <span className="flex size-12 items-center justify-center rounded-2xl bg-blue-tint text-blue-hover">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
              ) : null}
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-midnight sm:text-3xl">
                {title}
              </h1>
              {description ? (
                <p className="mt-2 max-w-sm text-sm leading-6 text-muted">{description}</p>
              ) : null}
            </div>

            <div className="mt-6">{children}</div>
          </Card>

          {footer ? <p className="mt-6 text-center text-sm text-muted">{footer}</p> : null}
        </div>
      </Container>
    </Section>
  );
}
