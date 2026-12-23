import { Gamepad2, Lock, Mail, Rocket, Settings, User } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { LanguageButton, ThemeButton } from "../layout/HeaderControls";
import { Avatar } from "../ui/Avatar";
import { Banner } from "../ui/Banner";
import { Button, ButtonLink, IconButton } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";
import { Field, PasswordField } from "../ui/Field";
import { type BubbleColor, IconBubble } from "../ui/IconBubble";
import { Logo } from "../ui/Logo";
import { RoleBadge } from "../ui/RoleBadge";
import { Skeleton } from "../ui/Skeleton";
import { Spinner } from "../ui/Spinner";
import { useToast } from "../ui/Toast";

// A page for developers and reviewers: every building block in every state, in the current theme and language. It is
// not translated on purpose (it is not part of the product); use the buttons in the corner to switch theme.

const swatches = [
  ["cc-green", "bg-cc-green"],
  ["cc-green-light", "bg-cc-green-light"],
  ["cc-red", "bg-cc-red"],
  ["cc-yellow-light", "bg-cc-yellow-light"],
  ["cc-purple", "bg-cc-purple"],
  ["cc-orange", "bg-cc-orange"],
  ["cc-pink", "bg-cc-pink"],
  ["cc-blue", "bg-cc-blue"],
  ["cc-offwhite", "bg-cc-offwhite"],
  ["cc-black", "bg-cc-black"],
];
const themeSwatches = [
  ["bg", "bg-bg"],
  ["bg-alt", "bg-bg-alt"],
  ["card", "bg-card"],
  ["ink", "bg-ink"],
  ["ink-muted", "bg-ink-muted"],
  ["line", "bg-line"],
  ["accent", "bg-accent"],
  ["danger", "bg-danger"],
  ["highlight", "bg-highlight"],
  ["notice", "bg-notice"],
  ["skeleton", "bg-skeleton"],
];
const bubbleColors: BubbleColor[] = ["green", "yellow", "blue", "pink", "orange", "purple", "red"];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-h1">{title}</h2>
      {children}
    </section>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-4">{children}</div>
);

function Swatches({ items }: { items: string[][] }) {
  return (
    <div className="flex flex-wrap gap-3">
      {items.map(([name, bg]) => (
        <div key={name} className="flex w-24 flex-col gap-1">
          <div className={`h-12 rounded-md border-2 border-line ${bg}`} />
          <span className="text-caption text-ink-muted">{name}</span>
        </div>
      ))}
    </div>
  );
}

export function Styleguide() {
  const toast = useToast();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 pb-16">
      <header className="sticky top-0 z-10 -mx-4 flex items-center gap-2 border-b-2 border-line bg-card px-4 py-3">
        <Link to="/" aria-label="Home">
          <Logo />
        </Link>
        <span className="text-label text-ink-muted">Styleguide</span>
        <span className="flex-1" />
        <LanguageButton />
        <ThemeButton />
      </header>

      <Section title="Colours">
        <Swatches items={swatches} />
        <Swatches items={themeSwatches} />
      </Section>

      <Section title="Type (Lexend)">
        <div className="flex flex-col gap-2">
          <p className="text-display">Make your ideas</p>
          <p className="text-h1">Heading 1: Welcome back</p>
          <p className="text-h2">Heading 2: Your apps</p>
          <p className="text-body">Body: Code Club is a global community of clubs. ăâîșț</p>
          <p className="text-small">Small: Make an account. It takes a minute.</p>
          <p className="text-label">Label: Create account</p>
          <p className="text-caption">Caption: Only apps you can open are listed.</p>
        </div>
      </Section>

      <Section title="Buttons">
        <Row>
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Logging in</Button>
          <Button variant="secondary" loading>
            Loading
          </Button>
          <Button disabled>Disabled</Button>
          <ButtonLink to="/login">Link as button</ButtonLink>
          <IconButton label="Settings">
            <Settings aria-hidden="true" className="size-[18px]" />
          </IconButton>
        </Row>
      </Section>

      <Section title="Fields">
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <Field label="Default" icon={User} placeholder="Username" />
          <Field
            label="With hint"
            icon={Mail}
            placeholder="name@school.ro"
            hint="We never share it."
          />
          <Field
            label="Error"
            icon={User}
            defaultValue="ana.m"
            error="That username is taken. Try another."
          />
          <PasswordField label="Password" icon={Lock} defaultValue="secret-password" />
        </div>
      </Section>

      <Section title="Identity">
        <Row>
          <Avatar name="Ana Marin" size="s" />
          <Avatar name="Ana Marin" size="m" />
          <Avatar name="Ana Marin" size="l" />
          <Avatar name="" size="l" />
          <RoleBadge roleName="Admin" />
          <RoleBadge roleName="Mentor" />
          <RoleBadge roleName="Student" />
        </Row>
        {(["l", "m", "s"] as const).map((size) => (
          <Row key={size}>
            {bubbleColors.map((color) => (
              <IconBubble
                key={color}
                color={color}
                size={size}
                icon={color === "purple" ? Gamepad2 : Rocket}
              />
            ))}
          </Row>
        ))}
      </Section>

      <Section title="Feedback">
        <div className="flex max-w-xl flex-col gap-3">
          <Banner kind="offline" action="Retry">
            Cannot reach the server. Check the connection.
          </Banner>
          <Banner kind="error" action="Retry">
            Something went wrong. Try again.
          </Banner>
        </div>
        <Row>
          <Button
            variant="secondary"
            onClick={() => toast.show("info", "Your language was changed.")}
          >
            Show info toast
          </Button>
          <Button variant="secondary" onClick={() => toast.show("success", "Settings saved.")}>
            Show success toast
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.show("error", "Your session ended. Log in again.")}
          >
            Show error toast
          </Button>
        </Row>
        <Row>
          <Spinner />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-20 w-48 rounded-lg" />
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </Row>
      </Section>

      <Section title="Cards">
        <Row>
          <Card>
            <CardHeader
              icon={Rocket}
              color="yellow"
              title="Join the club"
              subtitle="Make an account. It takes a minute."
            />
          </Card>
          <Card>
            <CardHeader
              icon={Mail}
              color="blue"
              center
              title="Check your inbox"
              subtitle="We sent you a link."
            />
          </Card>
        </Row>
      </Section>
    </div>
  );
}
