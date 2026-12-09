import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
const buttonVariants = cva("", {
  variants: {
    variant: { primary: "gold", secondary: "secondary", icon: "icon" },
  },
  defaultVariants: { variant: "primary" },
});
export function Button({
  asChild = false,
  variant,
  className,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      data-slot="button"
      className={buttonVariants({ variant, className })}
      {...props}
    />
  );
}
