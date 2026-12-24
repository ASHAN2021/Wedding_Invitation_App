"use client";

import { CheckCircle2, Download, FileSpreadsheet, TriangleAlert, Upload } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { commitImport, previewImport } from "@/lib/guests/actions";
import {
  guessMapping,
  type ImportCheck,
  type ImportFieldKey,
  IMPORT_FIELDS,
  type ImportMapping,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
} from "@/lib/guests/import";
import { LANG_LABEL, SIDE_LABEL } from "@/lib/guests/labels";
import { formatPhone } from "@/lib/phone";

type Step = "upload" | "map" | "preview" | "done";
const NONE = "NONE";
const PREVIEW_LIMIT = 300;

const columnName = (index: number) => {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
};

/** Guest import (Section 6.4): upload → match columns → check every row → import. */
export function ImportWizard({ weddingId }: { weddingId: string }) {
  const ids = useId();
  const [step, setStep] = useState<Step>("upload");
  const [pending, startTransition] = useTransition();
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ImportMapping>({});
  const [check, setCheck] = useState<ImportCheck | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [summary, setSummary] = useState<{ added: number; skipped: number; failed: number } | null>(
    null,
  );
  const guestsHref = `/admin/weddings/${weddingId}/guests`;

  const upload = (file: File) => {
    if (file.size > MAX_IMPORT_BYTES) return void toast.error("The file is larger than 2 MB.");
    startTransition(async () => {
      const body = new FormData();
      body.set("file", file);
      try {
        const response = await fetch(`/api/guests/${weddingId}/parse`, { method: "POST", body });
        const result = (await response.json()) as
          | { ok: true; data: { headers: string[]; rows: string[][] } }
          | { ok: false; error: string };
        if (!result.ok) return void toast.error(result.error);
        setFileName(file.name);
        setHeaders(result.data.headers);
        setRows(result.data.rows);
        setMapping(guessMapping(result.data.headers));
        setStep("map");
      } catch {
        toast.error("Upload failed. Check your connection and try again.");
      }
    });
  };

  const runPreview = () =>
    startTransition(async () => {
      const result = await previewImport({ weddingId, mapping, rows, skipDuplicates });
      if (!result.ok) return void toast.error(result.error);
      setCheck(result.data);
      setOnlyProblems(false);
      setStep("preview");
    });

  const runImport = () =>
    startTransition(async () => {
      const result = await commitImport({ weddingId, mapping, rows, skipDuplicates });
      if (!result.ok) return void toast.error(result.error);
      setSummary(result.data);
      setStep("done");
    });

  const reset = () => {
    setStep("upload");
    setCheck(null);
    setSummary(null);
    setRows([]);
    setHeaders([]);
  };

  if (step === "upload") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>1. Upload your guest list</CardTitle>
          <CardDescription>
            An Excel (.xlsx) or CSV file with one guest per row and a header row on top. Up to{" "}
            {MAX_IMPORT_ROWS} guests and 2 MB per file.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <label
            htmlFor={`${ids}-file`}
            className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center hover:bg-muted/40"
          >
            <Upload className="size-6 text-muted-foreground" aria-hidden />
            <span className="font-medium">{pending ? "Reading the file…" : "Choose a file"}</span>
            <span className="text-sm text-muted-foreground">.xlsx or .csv</span>
            <input
              id={`${ids}-file`}
              type="file"
              accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              className="sr-only"
              disabled={pending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) upload(file);
              }}
            />
          </label>
          <p className="text-sm text-muted-foreground">
            Not sure how to lay it out?{" "}
            <a href="/api/guests/template" download className="font-medium text-primary underline">
              <Download className="mr-1 inline size-4" aria-hidden />
              Download the template
            </a>
            . Columns: name, WhatsApp number, side, group, max seats, language, notes. Only the name
            is required.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (step === "map") {
    const sample = rows.slice(0, 3);
    const used = (index: number, key: ImportFieldKey) =>
      Object.entries(mapping).some(([k, v]) => v === index && k !== key);
    return (
      <Card>
        <CardHeader>
          <CardTitle>2. Match your columns</CardTitle>
          <CardDescription>
            <FileSpreadsheet className="mr-1 inline size-4" aria-hidden />
            {fileName}: {rows.length} {rows.length === 1 ? "row" : "rows"}. We guessed the columns;
            check them below.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {IMPORT_FIELDS.map((field) => {
              const value = mapping[field.key];
              return (
                <div key={field.key} className="grid gap-1.5">
                  <Label htmlFor={`${ids}-${field.key}`}>
                    {field.label}
                    {field.required ? " (required)" : ""}
                  </Label>
                  <Select
                    value={value === undefined ? NONE : String(value)}
                    onValueChange={(v) =>
                      setMapping((m) => {
                        const next = { ...m };
                        if (v === NONE) delete next[field.key];
                        else next[field.key] = Number(v);
                        return next;
                      })
                    }
                  >
                    <SelectTrigger id={`${ids}-${field.key}`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Not in my file</SelectItem>
                      {headers.map((h, i) => (
                        <SelectItem key={i} value={String(i)} disabled={used(i, field.key)}>
                          {columnName(i)}: {h || "(no header)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {value !== undefined && sample.length > 0 ? (
                    <p className="truncate text-xs text-muted-foreground">
                      e.g. {sample.map((r) => r[value] || "–").join(", ")}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className="text-sm text-muted-foreground">
            Empty side means Both; empty seats use the wedding default; empty language uses the
            wedding&apos;s default language.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending || mapping.displayName === undefined} onClick={runPreview}>
              {pending ? "Checking…" : "Check the rows"}
            </Button>
            <Button variant="outline" onClick={reset}>
              Choose another file
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (step === "preview" && check) {
    const toImport = check.valid + (skipDuplicates ? 0 : check.duplicates);
    const shown = (
      onlyProblems ? check.results.filter((r) => !r.guest || r.duplicateOf) : check.results
    ).slice(0, PREVIEW_LIMIT);
    return (
      <Card>
        <CardHeader>
          <CardTitle>3. Check before importing</CardTitle>
          <CardDescription>Nothing has been saved yet.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <ul className="grid gap-2 sm:grid-cols-3" aria-label="Summary">
            <li className="rounded-lg border p-3">
              <span className="block text-2xl font-semibold">{check.valid}</span>
              <span className="text-sm text-muted-foreground">ready to import</span>
            </li>
            <li className="rounded-lg border p-3">
              <span className="block text-2xl font-semibold">{check.duplicates}</span>
              <span className="text-sm text-muted-foreground">phone number already listed</span>
            </li>
            <li className="rounded-lg border p-3">
              <span className="block text-2xl font-semibold">{check.invalid}</span>
              <span className="text-sm text-muted-foreground">
                with problems (will be left out)
              </span>
            </li>
          </ul>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {check.duplicates > 0 ? (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={skipDuplicates}
                  onCheckedChange={(on) => setSkipDuplicates(on === true)}
                />
                Skip guests whose number is already on the list
              </label>
            ) : null}
            {check.invalid + check.duplicates > 0 ? (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={onlyProblems}
                  onCheckedChange={(on) => setOnlyProblems(on === true)}
                />
                Show only rows that need attention
              </label>
            ) : null}
          </div>

          <div className="max-h-[28rem] overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 border-b bg-muted text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    Row
                  </th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    Name
                  </th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    Phone
                  </th>
                  <th scope="col" className="hidden px-3 py-2 text-left font-medium sm:table-cell">
                    Side · Group · Seats
                  </th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">
                    Result
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {shown.map((r) => (
                  <tr
                    key={r.row}
                    className={!r.guest ? "bg-red-50/60 dark:bg-red-950/30" : undefined}
                  >
                    <td className="px-3 py-2 text-muted-foreground">{r.row}</td>
                    <td className="px-3 py-2 break-words">{r.guest?.displayName ?? "–"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.guest?.phoneE164 ? formatPhone(r.guest.phoneE164) : "–"}
                    </td>
                    <td className="hidden px-3 py-2 sm:table-cell">
                      {r.guest
                        ? [
                            SIDE_LABEL[r.guest.side],
                            r.guest.groupName,
                            `${r.guest.maxSeats} seats`,
                            r.guest.lang ? LANG_LABEL[r.guest.lang] : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "–"}
                    </td>
                    <td className="px-3 py-2">
                      {!r.guest ? (
                        <span className="text-destructive">{r.errors.join(". ")}</span>
                      ) : r.duplicateOf ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                          <TriangleAlert className="size-4 shrink-0" aria-hidden />
                          Same number as {r.duplicateOf}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400">
                          <CheckCircle2 className="size-4" aria-hidden /> Ready
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {check.results.length > shown.length && !onlyProblems ? (
            <p className="text-xs text-muted-foreground">
              Showing the first {PREVIEW_LIMIT} rows; all rows are checked and imported.
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button disabled={pending || toImport === 0} onClick={runImport}>
              {pending ? "Importing…" : `Import ${toImport} ${toImport === 1 ? "guest" : "guests"}`}
            </Button>
            <Button variant="outline" onClick={() => setStep("map")} disabled={pending}>
              Back to columns
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import finished</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="grid gap-1 text-sm" aria-label="Import result">
          <li>
            <strong>{summary?.added ?? 0}</strong> added
          </li>
          <li>
            <strong>{summary?.skipped ?? 0}</strong> skipped (number already on the list)
          </li>
          <li>
            <strong>{summary?.failed ?? 0}</strong> failed (problems in the row)
          </li>
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href={guestsHref}>Go to the guest list</Link>
          </Button>
          <Button variant="outline" onClick={reset}>
            Import another file
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
