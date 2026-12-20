import LiveTable from "@/components/LiveTable";

export default async function Page({ params }: { params: Promise<{ address: string }> }) {
  return <LiveTable address={(await params).address} />;
}
