"use client";

import { use } from "react";
import { InboxView } from "@/components/Inbox";

export default function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <InboxView selectedId={id} />;
}
