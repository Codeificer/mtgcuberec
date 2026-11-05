import PipelineDashboard from "@/components/PipelineDashboard";

/**
 * Admin dashboard page.
 * Renders the live-polling PipelineDashboard client component.
 * All data fetching is done client-side via /api/pipeline/* proxy routes.
 */
export default function AdminDashboardPage() {
  return <PipelineDashboard />;
}
