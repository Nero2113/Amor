import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/** Design: Design system › Button (Variant × Size). */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "gold";
export type ButtonSize = "md" | "lg";

/**
 * "Taped label" (owner's pick): each button is a slightly tilted label held on with a strip
 * of tape, like the scrapbook polaroids. It straightens up on hover and presses in on tap.
 * Ghost buttons are quiet links with a dashed coral underline and no tape.
 */
const TAPED =
  "-rotate-[1.2deg] shadow-[0_3px_8px_rgba(46,10,20,0.2)] hover:rotate-0 hover:scale-[1.02] active:rotate-0 active:scale-[0.97] " +
  "before:pointer-events-none before:absolute before:-top-2 before:left-3.5 before:h-3.5 before:w-[2.125rem] before:-rotate-6 before:content-['']";
const VARIANTS: Record<ButtonVariant, string> = {
  primary: `${TAPED} bg-accent text-on-accent before:bg-highlight/80 hover:bg-[#ff8466]`,
  secondary: `${TAPED} bg-[#FFE7B8] text-ink before:bg-accent/55 hover:bg-[#ffefcc]`,
  ghost:
    "rounded-none border-b-2 border-dashed border-accent bg-transparent px-1 text-ink-brand hover:border-solid",
  gold: `${TAPED} bg-highlight text-on-accent before:bg-accent/55 hover:bg-[#ffc06a]`,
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
    "relative inline-flex min-w-11 items-center justify-center gap-2 rounded-sm text-center transition-[transform,background-color,border-color] duration-150",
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
