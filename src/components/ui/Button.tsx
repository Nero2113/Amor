import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/** Figma: Design system › Button (Variant × Size). */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "gold";
export type ButtonSize = "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent hover:bg-[#ff8466] active:bg-[#f2573a]",
  secondary: "bg-surface text-ink-brand border-2 border-line-strong hover:bg-app",
  ghost: "bg-transparent text-ink-brand hover:bg-app",
  gold: "bg-highlight text-on-accent hover:bg-[#ffc06a]",
};
const SIZES: Record<ButtonSize, string> = {
  md: "min-h-11 px-5 text-label-m",
  lg: "min-h-13 px-6 text-label-m",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  extra?: string,
) {
  return cn(
    "inline-flex min-w-11 items-center justify-center gap-2 rounded-md text-center transition-colors duration-150",
    "disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
};

/** A button. Pass `href` to render a link that looks like a button. */
export function Button(
  props: CommonProps &
    ({ href: string } | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)),
) {
  const { variant, size, className, children } = props;
  const classes = buttonClasses(variant, size, className);
  if (props.href !== undefined) {
    const external = /^https?:\/\//.test(props.href);
    return external ? (
      <a href={props.href} className={classes}>
        {children}
      </a>
    ) : (
      <Link href={props.href} className={classes}>
        {children}
      </Link>
    );
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { variant: _v, size: _s, className: _c, href: _h, type = "button", ...rest } = props;
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
