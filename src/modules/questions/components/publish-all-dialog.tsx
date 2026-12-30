"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AsyncButton } from "@/components/feedback/async-button";
import { Notice } from "@/components/feedback/notice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest, ApiError } from "@/lib/api-client";
import { questionPublishBatchSize, type QuestionPublishPreview, type QuestionPublishResult, type QuestionPublishTarget } from "../contracts";

const endpoint = "/api/v1/admin/questions/publish-all";
const emptyResult: QuestionPublishResult = { published: 0, alreadyPublished: 0, skipped: 0 };
const count = (value: number) => value.toLocaleString();

export function PublishAllDialog({ userId, filters }: { userId: string; filters: string }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [batch, setBatch] = useState<QuestionPublishTarget[] | null>(null);
  const [progress, setProgress] = useState(emptyResult);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const cancel = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  const preview = useQuery({
    queryKey: ["questions-publish-preview", userId, filters],
    enabled: open && batch === null,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(filters);
      params.delete("page");
      params.delete("limit");
      params.delete("after");
      const targets: QuestionPublishTarget[] = [];
      let next: string | null = null;
      do {
        signal.throwIfAborted();
        if (next) params.set("after", next);
        const result: QuestionPublishPreview = await apiRequest(`${endpoint}?${params}`);
        targets.push(...result.items);
        next = result.next;
      } while (next);
      return targets;
    },
  });
  const processed = progress.published + progress.alreadyPublished + progress.skipped;
  const total = (batch ?? preview.data)?.length ?? 0;
  const finished = batch !== null && processed === total;

  function changeOpen(next: boolean) {
    if (inFlight.current) return;
    if (!next) {
      setBatch(null);
      setProgress(emptyResult);
      setError("");
      void client.cancelQueries({ queryKey: ["questions-publish-preview", userId, filters], exact: true });
    } else {
      void client.invalidateQueries({ queryKey: ["questions-publish-preview", userId, filters], exact: true });
    }
    setOpen(next);
  }

  async function publish() {
    const targets = batch ?? preview.data;
    if (inFlight.current || !targets?.length) return;
    inFlight.current = true;
    setBatch(targets);
    setPending(true);
    setError("");
    let completed = progress;
    try {
      for (let start = processed; start < targets.length; start += questionPublishBatchSize) {
        const result = await apiRequest<QuestionPublishResult>(endpoint, {
          reviewed: true,
          questions: targets.slice(start, start + questionPublishBatchSize),
        });
        completed = {
          published: completed.published + result.published,
          alreadyPublished: completed.alreadyPublished + result.alreadyPublished,
          skipped: completed.skipped + result.skipped,
        };
        setProgress(completed);
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "The next batch could not be published. Try again.");
    } finally {
      inFlight.current = false;
      setPending(false);
      void client.invalidateQueries({ queryKey: ["questions", userId] });
      void client.invalidateQueries({ queryKey: ["taxonomy", userId] });
    }
  }

  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger render={<Button type="button" />}>Publish all</DialogTrigger>
    <DialogContent initialFocus={cancel} showCloseButton={!pending}>
      <DialogHeader>
        <DialogTitle>Publish all matching questions</DialogTitle>
        <DialogDescription>Applies to all results matching the current filters, across every page. Confirm that you reviewed these questions to approve drafts and publish them.</DialogDescription>
      </DialogHeader>
      {!batch && preview.isFetching && <p role="status" className="text-sm text-muted-foreground">Finding eligible questions…</p>}
      {!batch && preview.isError && <Notice tone="error" title="Could not load matching questions"
        action={<Button type="button" variant="outline" size="sm" onClick={() => void preview.refetch()}>Retry</Button>} />}
      {!batch && preview.isSuccess && !preview.isFetching && <p className="text-sm">
        {total ? `${count(total)} questions are ready to publish. Practice questions become available in subjects with practice enabled.` : "No eligible questions match the current filters."}
      </p>}
      {batch && <p role="status" className="text-sm">
        {count(processed)} of {count(total)} processed. {count(progress.published)} published, {count(progress.alreadyPublished)} already published, {count(progress.skipped)} skipped.
      </p>}
      {error && <Notice tone="error" title="Publication paused">{error}</Notice>}
      {finished && progress.skipped > 0 && <p className="text-sm text-muted-foreground">Open a new preview to review versions or academic records that changed.</p>}
      <DialogFooter>
        <Button ref={cancel} type="button" variant="outline" disabled={pending} onClick={() => changeOpen(false)}>{batch ? "Close" : "Cancel"}</Button>
        {!finished && <AsyncButton type="button" pending={pending} pendingLabel="Publishing…" disabled={!total || (!batch && (!preview.isSuccess || preview.isFetching))} onClick={() => void publish()}>
          {batch ? "Resume publishing" : "Approve & publish all"}
        </AsyncButton>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
