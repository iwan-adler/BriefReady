"use client";

import {
  Briefcase,
  Hash,
  Mail,
  MessageCircle,
  MessageSquare,
  Send,
} from "lucide-react";
import type { ChannelId } from "@/lib/clients";

interface ChannelIconProps {
  channel: ChannelId;
  className?: string;
}

export function ChannelIcon({ channel, className = "size-3.5" }: ChannelIconProps) {
  switch (channel) {
    case "whatsapp":
      return <MessageCircle className={className} />;
    case "email":
      return <Mail className={className} />;
    case "instagram":
      return <Send className={className} />;
    case "slack":
      return <Hash className={className} />;
    case "linkedin":
      return <Briefcase className={className} />;
    case "discord":
      return <MessageSquare className={className} />;
  }
}

export function channelAccentClass(channel: ChannelId): string {
  switch (channel) {
    case "whatsapp":
      return "text-emerald-500 dark:text-emerald-400";
    case "email":
      return "text-sky-500 dark:text-sky-400";
    case "instagram":
      return "text-fuchsia-500 dark:text-fuchsia-400";
    case "slack":
      return "text-violet-500 dark:text-violet-400";
    case "linkedin":
      return "text-blue-500 dark:text-blue-400";
    case "discord":
      return "text-indigo-500 dark:text-indigo-400";
  }
}
