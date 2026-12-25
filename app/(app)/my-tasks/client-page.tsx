"use client";

import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getUserIncompleteTasks } from "@/lib/client-queries";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";
import MyTasksBoard from "@/components/MyTasksBoard";

function MyTasksContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [searchKeyword, setSearchKeyword] = useState(initialQuery);
  const search = initialQuery.trim();
  const [result, loading, queryError] = useWorkspaceQuery("my-tasks:", () =>
    getUserIncompleteTasks()
  );
  const tasks = result?.success ? result.tasks || [] : [];
  const error =
    queryError?.message ||
    (result && !result.success ? result.message || "Failed to load tasks" : null);

  useEffect(() => {
    setSearchKeyword(initialQuery);
  }, [initialQuery]);

  const handleSearch = () => {
    const q = searchKeyword.trim();
    router.push(q ? `/my-tasks?q=${encodeURIComponent(q)}` : "/my-tasks");
  };

  return (
    <MyTasksBoard
      searchKeyword={searchKeyword}
      activeSearch={search}
      onSearchKeywordChange={setSearchKeyword}
      onSearch={handleSearch}
      loading={loading}
      error={error}
      tasks={tasks}
    />
  );
}

export default function MyTasksPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16 min-h-[200px]">
          <LoadingSpinner />
        </div>
      }
    >
      <MyTasksContent />
    </Suspense>
  );
}
