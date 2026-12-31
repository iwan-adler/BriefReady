import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all cursor-pointer active:scale-[0.985] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-white/45",
  {
    variants: {
      variant: {
        default:
          "border border-white/30 bg-white/18 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] hover:bg-white/26",
        destructive:
          "border border-red-300/35 bg-red-500/28 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-red-500/38",
        outline:
          "border border-white/22 bg-white/10 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-white/16 hover:text-white",
        secondary:
          "border border-white/18 bg-white/12 text-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-white/18",
        ghost:
          "border border-transparent text-white/80 hover:bg-white/10 hover:text-white",
        link: "text-white underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3.5 py-2",
        sm: "h-8 rounded-lg gap-1.5 px-2.5 text-xs",
        lg: "h-10 rounded-lg px-5",
        icon: "size-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
