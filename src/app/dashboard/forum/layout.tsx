import type { ReactNode } from "react"
import { CommunityAvailability } from "@/components/dashboard/community-availability"

export default function Layout({ children }: { children: ReactNode }) {
  return <CommunityAvailability table="forum_posts">{children}</CommunityAvailability>
}
