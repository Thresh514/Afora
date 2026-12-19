"use client";

import { useEffect } from "react";
import { useAuth, useUser } from "@/lib/auth-client";
import { useRouter, useParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import Leaderboard from "@/components/Leaderboard";
import { UserScore } from "@/types/types";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getProjectLeaderboard } from "@/lib/client-queries";

function LeaderboardPage() {
  const params = useParams();
  const id = params.id as string;
  const projId = params.projId as string;

  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const [result, loading] = useWorkspaceQuery(`leaderboard:${projId}`, () =>
    getProjectLeaderboard(projId)
  );
  const userScores: UserScore[] = (result?.success ? result.leaderboard || [] : []).map(
    (score) => ({
      userId: score.id,
      email: score.user_email,
      totalPoints: score.total_points,
      tasksCompleted: score.tasks_completed,
      tasksAssigned: score.tasks_assigned,
      averageCompletionTime: score.average_completion_time || 0,
      streak: score.streak || 0,
    })
  );

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.replace("/login");
    }
  }, [isLoaded, isSignedIn, router]);

  if (!isSignedIn) return null;

  if (loading) {
    return <Skeleton className="w-full h-96" />;
  }

  return (
    <div className="container mx-auto p-6">
      {/* Navigation */}
      <div className="mb-6">
        <Link href={`/org/${id}/proj/${projId}`}>
          <Button variant="ghost" className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Team
          </Button>
        </Link>
      </div>

      {/* Leaderboard Component */}
      <Leaderboard userScores={userScores} currentUserEmail={user?.email} />
    </div>
  );
}

export default LeaderboardPage;
