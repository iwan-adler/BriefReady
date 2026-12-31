"use client";

import * as React from "react";
import { motion, type HTMLMotionProps, type Transition } from "motion/react";

export const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.75,
};

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 280,
  damping: 28,
  mass: 0.9,
};

export const FADE_SLIDE_FAST: Transition = {
  duration: 0.28,
  ease: EASE_OUT_EXPO,
};

export function MotionPage({
  children,
  className = "",
  ...rest
}: HTMLMotionProps<"div">) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
      transition={{ duration: 0.26, ease: EASE_OUT_EXPO }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface MotionCardProps extends HTMLMotionProps<"div"> {
  delay?: number;
  hoverLift?: boolean;
}

export function MotionCard({
  children,
  delay = 0,
  hoverLift = false,
  className = "",
  ...rest
}: MotionCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.34,
        delay,
        ease: EASE_OUT_EXPO,
      }}
      whileHover={hoverLift ? { y: -2, transition: SPRING_SNAPPY } : undefined}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface MotionStaggerProps extends HTMLMotionProps<"div"> {
  delayChildren?: number;
  staggerChildren?: number;
}

export function MotionStagger({
  children,
  delayChildren = 0.03,
  staggerChildren = 0.04,
  className = "",
  ...rest
}: MotionStaggerProps) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren,
            staggerChildren,
          },
        },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function MotionItem({
  children,
  className = "",
  ...rest
}: HTMLMotionProps<"div">) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 8 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.28, ease: EASE_OUT_EXPO },
        },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface AnimatedPillProps {
  layoutId: string;
  className?: string;
}

export function AnimatedPill({ layoutId, className = "" }: AnimatedPillProps) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={SPRING_SNAPPY}
      className={className}
      aria-hidden="true"
    />
  );
}

export function AnimatedNumber({
  value,
  className = "",
}: {
  value: number | string;
  className?: string;
}) {
  return (
    <motion.span
      key={String(value)}
      initial={{ opacity: 0, y: -5, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
      className={`inline-block tabular-nums ${className}`}
    >
      {value}
    </motion.span>
  );
}
