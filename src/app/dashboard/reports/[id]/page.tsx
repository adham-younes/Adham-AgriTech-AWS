import { FieldReports } from "@/components/dashboard/field-reports"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <FieldReports id={(await params).id} />
}
