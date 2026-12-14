import { useParams } from "react-router";
import { ApplicationGeneratorPage as Generator } from "../generate/ApplicationGenerator";

export default function ApplicationGeneratorPage() {
  const { applicationId = "" } = useParams();
  // Keyed so moving to another application starts from that one's seed and session.
  return <Generator key={applicationId} applicationId={applicationId} />;
}
