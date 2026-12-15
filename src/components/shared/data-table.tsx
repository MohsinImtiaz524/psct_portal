"use client";
import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/states";

export function DataTable<T extends { id: string }>({ rows, columns, label, total, page, limit, onPage }: {
  rows: T[]; columns: { key: string; title: string; render: (row: T) => ReactNode }[]; label: string; total: number; page: number; limit: number; onPage: (page: number) => void;
}) {
  return <div className="space-y-4">
    {!rows.length ? <EmptyState title="No records found" description="Create a record or adjust your search and status filters." /> : <div className="overflow-hidden rounded-surface border"><Table aria-label={label}><TableHeader><TableRow>{columns.map(column => <TableHead key={column.key}>{column.title}</TableHead>)}</TableRow></TableHeader><TableBody>{rows.map(row => <TableRow key={row.id}>{columns.map(column => <TableCell key={column.key} className="align-top">{column.render(row)}</TableCell>)}</TableRow>)}</TableBody></Table></div>}
    <nav aria-label={`${label} pagination`} className="flex flex-wrap items-center justify-between gap-3 text-sm"><p className="text-muted-foreground">{total} records · Page {page} of {Math.max(1, Math.ceil(total / limit))}</p><div className="flex gap-2"><Button variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button><Button variant="outline" disabled={page * limit >= total} onClick={() => onPage(page + 1)}>Next</Button></div></nav>
  </div>;
}
