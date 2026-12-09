"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { apiGet } from "@/lib/api";
import type { Repository } from "@/lib/types";

type RepoContextValue = {
  repos: Repository[];
  selectedRepo: Repository | null;
  selectedRepoId: string;
  setSelectedRepoId: (repoId: string) => void;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<unknown>;
};

const RepoContext = createContext<RepoContextValue | null>(null);
const STORAGE_KEY = "repobride.repoId";

export function RepoProvider({ children }: { children: React.ReactNode }) {
  const [selectedRepoId, setSelectedRepoIdState] = useState("");
  const query = useQuery({
    queryKey: ["repos"],
    queryFn: () => apiGet<Repository[]>("/api/repos")
  });

  const repos = useMemo(() => query.data ?? [], [query.data]);

  useEffect(() => {
    if (!repos.length) return;
    const stored = window.localStorage.getItem(STORAGE_KEY) ?? "";
    const preferred = repos.some((repo) => repo.id === stored)
      ? stored
      : repos.some((repo) => repo.id === selectedRepoId)
        ? selectedRepoId
        : repos[0].id;
    if (preferred !== selectedRepoId) {
      setSelectedRepoIdState(preferred);
      window.localStorage.setItem(STORAGE_KEY, preferred);
    }
  }, [repos, selectedRepoId]);

  function setSelectedRepoId(repoId: string) {
    setSelectedRepoIdState(repoId);
    if (repoId) window.localStorage.setItem(STORAGE_KEY, repoId);
  }

  const selectedRepo = useMemo(
    () => repos.find((repo) => repo.id === selectedRepoId) ?? repos[0] ?? null,
    [repos, selectedRepoId]
  );

  const value = useMemo<RepoContextValue>(
    () => ({
      repos,
      selectedRepo,
      selectedRepoId: selectedRepo?.id ?? "",
      setSelectedRepoId,
      loading: query.isLoading,
      error: query.error instanceof Error ? query.error.message : null,
      refresh: query.refetch
    }),
    [query.error, query.isLoading, query.refetch, repos, selectedRepo]
  );

  return <RepoContext.Provider value={value}>{children}</RepoContext.Provider>;
}

export function useRepos() {
  const context = useContext(RepoContext);
  if (!context) throw new Error("useRepos must be used inside RepoProvider");
  return context;
}
