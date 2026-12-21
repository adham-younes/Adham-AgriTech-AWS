import { AgriculturalRecords } from "@/components/dashboard/agricultural-records"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AgriculturalRecords kind="irrigation" mode="detail" id={(await params).id} />
}
