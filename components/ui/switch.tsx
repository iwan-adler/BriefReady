"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex h-[1.35rem] w-10 shrink-0 items-center rounded-full border p-[2px] transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-50",
        "data-[state=unchecked]:border-white/25 data-[state=unchecked]:bg-white/22 data-[state=unchecked]:shadow-[inset_0_1px_2px_rgba(0,0,0,0.16)]",
        "data-[state=checked]:border-white/45 data-[state=checked]:bg-white/42 data-[state=checked]:shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block size-4 rounded-full bg-white ring-0 shadow-[0_2px_6px_rgba(0,0,0,0.22)] transition-transform duration-150 motion-reduce:transition-none data-[state=checked]:translate-x-[calc(100%+2px)] data-[state=unchecked]:translate-x-0",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
