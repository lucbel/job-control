"use client";

import { useState } from "react";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { contractTimeTypeLabels, contractTypeLabels, statusLabels, wfhPolicyLabels } from "@/lib/labels";
import type { FormState } from "@/lib/validation";

export type ProcessFormValues = {
  title: string;
  companyName: string;
  offerUrl: string;
  source: string;
  status: string;
  contractType: string;
  contractTimeType: string;
  wfhPolicy: string;
  onSiteDaysPerWeek: string;
  location: string;
  dailyRate: string;
  annualGrossSalary: string;
  currency: string;
  contractStartDate: string;
  contractEndDate: string;
  appliedAt: string;
  deadline: string;
  priority: string;
  interest: string;
  description: string;
  notes: string;
};

const scale = { "1": "1 (low)", "2": "2", "3": "3", "4": "4", "5": "5 (high)" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <legend className="px-1 text-sm font-semibold text-slate-900">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function ProcessForm({
  action,
  initial,
  companies,
  isNew,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial: ProcessFormValues;
  companies: string[];
  isNew: boolean;
}) {
  const [contractType, setContractType] = useState(initial.contractType);
  const [wfhPolicy, setWfhPolicy] = useState(initial.wfhPolicy);
  return (
    <ActionForm action={action} className="space-y-6">
      {(state) => {
        const err = (k: keyof ProcessFormValues) => state.fieldErrors?.[k];
        return (
          <>
      <Section title="Offer">
        <Field label="Job title" htmlFor="title" error={err("title")}>
          <Input id="title" name="title" required maxLength={200} defaultValue={initial.title} />
        </Field>
        <Field label="Company" htmlFor="companyName" error={err("companyName")} hint="Pick an existing company or type a new one.">
          <Input id="companyName" name="companyName" required maxLength={200} list="company-list" defaultValue={initial.companyName} autoComplete="off" />
          <datalist id="company-list">
            {companies.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Link to the offer" htmlFor="offerUrl" error={err("offerUrl")}>
          <Input id="offerUrl" name="offerUrl" type="url" placeholder="https://" defaultValue={initial.offerUrl} />
        </Field>
        <Field label="Source" htmlFor="source" error={err("source")} hint="LinkedIn, InfoJobs, referral, recruiter…">
          <Input id="source" name="source" list="source-list" maxLength={100} defaultValue={initial.source} />
          <datalist id="source-list">
            {["LinkedIn", "InfoJobs", "Indeed", "Company website", "Referral", "Recruiter"].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        {isNew && (
          <Field label="Current status" htmlFor="status" error={err("status")}>
            <Select id="status" name="status" defaultValue={initial.status} options={statusLabels} />
          </Field>
        )}
        <Field label="Applied on" htmlFor="appliedAt" error={err("appliedAt")}>
          <Input id="appliedAt" name="appliedAt" type="date" defaultValue={initial.appliedAt} />
        </Field>
        <Field label="Deadline" htmlFor="deadline" error={err("deadline")}>
          <Input id="deadline" name="deadline" type="date" defaultValue={initial.deadline} />
        </Field>
      </Section>

      <Section title="Conditions">
        <Field label="Contract type" htmlFor="contractType" error={err("contractType")}>
          <Select
            id="contractType"
            name="contractType"
            value={contractType}
            onChange={(e) => setContractType(e.target.value)}
            options={contractTypeLabels}
          />
        </Field>
        <Field label="Contract time" htmlFor="contractTimeType" error={err("contractTimeType")}>
          <Select id="contractTimeType" name="contractTimeType" defaultValue={initial.contractTimeType} options={contractTimeTypeLabels} />
        </Field>
        <Field label="Work from home policy" htmlFor="wfhPolicy" error={err("wfhPolicy")}>
          <Select id="wfhPolicy" name="wfhPolicy" value={wfhPolicy} onChange={(e) => setWfhPolicy(e.target.value)} options={wfhPolicyLabels} />
        </Field>
        {wfhPolicy === "hybrid" && (
          <Field label="On-site days per week" htmlFor="onSiteDaysPerWeek" error={err("onSiteDaysPerWeek")}>
            <Input id="onSiteDaysPerWeek" name="onSiteDaysPerWeek" type="number" min={0} max={7} defaultValue={initial.onSiteDaysPerWeek} />
          </Field>
        )}
        <Field label="Location" htmlFor="location" error={err("location")}>
          <Input id="location" name="location" maxLength={200} defaultValue={initial.location} />
        </Field>
        <Field label="Contract start" htmlFor="contractStartDate" error={err("contractStartDate")} hint="Optional, for fixed-term contracts.">
          <Input id="contractStartDate" name="contractStartDate" type="date" defaultValue={initial.contractStartDate} />
        </Field>
        <Field label="Contract end" htmlFor="contractEndDate" error={err("contractEndDate")}>
          <Input id="contractEndDate" name="contractEndDate" type="date" defaultValue={initial.contractEndDate} />
        </Field>
      </Section>

      <Section title="Compensation">
        {contractType === "freelance" ? (
          <Field label="Daily rate" htmlFor="dailyRate" error={err("dailyRate")}>
            <Input id="dailyRate" name="dailyRate" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={initial.dailyRate} />
          </Field>
        ) : (
          <Field label="Annual gross salary" htmlFor="annualGrossSalary" error={err("annualGrossSalary")}>
            <Input
              id="annualGrossSalary"
              name="annualGrossSalary"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              defaultValue={initial.annualGrossSalary}
            />
          </Field>
        )}
        <Field label="Currency" htmlFor="currency" error={err("currency")}>
          <Input id="currency" name="currency" required maxLength={3} list="currency-list" defaultValue={initial.currency} className="uppercase" />
          <datalist id="currency-list">
            {["EUR", "USD", "GBP", "CHF"].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </Section>

      <Section title="Notes">
        <Field label="Priority" htmlFor="priority" error={err("priority")}>
          <Select id="priority" name="priority" defaultValue={initial.priority} options={scale} placeholder="—" />
        </Field>
        <Field label="Interest" htmlFor="interest" error={err("interest")}>
          <Select id="interest" name="interest" defaultValue={initial.interest} options={scale} placeholder="—" />
        </Field>
        <Field label="Job description" htmlFor="description" error={err("description")} className="sm:col-span-2" hint="Paste the offer text; offers often disappear from job sites.">
          <Textarea id="description" name="description" rows={6} defaultValue={initial.description} />
        </Field>
        <Field label="Notes" htmlFor="notes" error={err("notes")} className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={4} defaultValue={initial.notes} />
        </Field>
      </Section>

      <FormMessage />
      <div className="flex gap-2">
        <SubmitButton>{isNew ? "Create process" : "Save changes"}</SubmitButton>
      </div>
          </>
        );
      }}
    </ActionForm>
  );
}
