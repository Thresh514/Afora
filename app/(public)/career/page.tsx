import type { Metadata } from "next";
import CareerListing from "@/components/CareerListing";

export const metadata: Metadata = {
  title: "Careers · Afora",
  description: "Open roles at Afora.",
};

export default function CareerPage() {
  return <CareerListing />;
}
