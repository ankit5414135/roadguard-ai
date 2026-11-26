import PageHeader from "@/components/ui/PageHeader";
import ComplaintForm from "@/components/complaints/ComplaintForm";
import { connectDB } from "@/lib/db";
import { Road } from "@/models";

export const metadata = { title: "Report a problem" };

export default async function NewComplaintPage() {
  await connectDB();
  const roads = await Road.find().populate("ward", "number").sort({ name: 1 }).lean();
  const options = roads.map((r) => ({ id: String(r._id), name: r.name, ward: r.ward?.number, latitude: r.latitude, longitude: r.longitude }));

  return (
    <>
      <PageHeader title="Report a road problem" description="Tell the municipality about a pothole or other road damage. An inspection officer will review it, and you can follow what happens." />
      <ComplaintForm roads={options} />
    </>
  );
}
