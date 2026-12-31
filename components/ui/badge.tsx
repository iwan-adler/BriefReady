import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]",
  {
    variants: {
      variant: {
        default: "border-white/28 bg-white/18 text-white",
        secondary: "border-white/20 bg-white/10 text-white/92",
        destructive: "border-red-300/35 bg-red-500/22 text-red-100",
        outline: "border-white/22 bg-white/[0.07] text-white/92",
        confirmed: "border-emerald-200/38 bg-emerald-400/18 text-emerald-50",
        unclear: "border-amber-200/38 bg-amber-300/18 text-amber-50",
        missing: "border-white/18 bg-white/[0.07] text-white/70",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span";
  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
