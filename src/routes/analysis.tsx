import { createFileRoute } from "@tanstack/react-router";
import { DashaGocharAnalysis } from "@/components/dasha-gochar-analysis";

export const Route = createFileRoute("/analysis")({ component: DashaGocharAnalysis });
