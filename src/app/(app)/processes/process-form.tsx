"use client";

import { useState } from "react";
import { useMessages, useTranslations } from "next-intl";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { NEW_COMPANY, SOURCE_SUGGESTIONS, type FormState } from "@/lib/validation";

export type ProcessFormValues = {
  title: string;
  companyId: string;
  offerUrl: string;
  source: string;
  status: string;
  contractType: string;
  contractTimeType: string;
  wfhPolicy: string;
  onSiteDaysPerWeek: string;
  location: string;
  dailyRateMin: string;
  dailyRateMax: string;
  annualGrossSalaryMin: string;
  annualGrossSalaryMax: string;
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

function MoneyInput({ name, defaultValue }: { name: string; defaultValue: string }) {
  return <Input id={name} name={name} type="number" min={0} step="0.01" inputMode="decimal" defaultValue={defaultValue} />;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <legend className="px-1 text-sm font-semibold text-slate-900">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/**
 * Company field: a list of the user's companies plus "Add a new company", which shows the new company's
 * fields in place. With no companies yet it starts on the new company fields.
 */
function CompanyPicker({
  companies,
  initialId,
  errors,
}: {
  companies: { id: string; name: string }[];
  initialId: string;
  errors?: Record<string, string[] | undefined>;
}) {
  const t = useTranslations("processForm");
  const [choice, setChoice] = useState(initialId || (companies.length ? "" : NEW_COMPANY));
  const isNew = choice === NEW_COMPANY;
  const options: Record<string, string> = Object.fromEntries(companies.map((c) => [c.id, c.name]));
  options[NEW_COMPANY] = t("addNewCompanyOption");
  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("company")} htmlFor="companyId" error={errors?.companyId}>
          <div className="flex gap-2">
            <Select
              id="companyId"
              name="companyId"
              required
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
              placeholder={t("chooseCompany")}
              options={options}
              className="min-w-0 flex-1"
            />
            {!isNew && (
              <button
                type="button"
                onClick={() => setChoice(NEW_COMPANY)}
                className="shrink-0 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t("newCompanyButton")}
              </button>
            )}
          </div>
        </Field>
      </div>
      {isNew && (
        <div className="grid gap-4 rounded-md border border-blue-200 bg-blue-50/50 p-3 sm:grid-cols-3">
          <Field label={t("newCompanyName")} htmlFor="newCompanyName" error={errors?.newCompanyName}>
            <Input id="newCompanyName" name="newCompanyName" required maxLength={200} autoFocus={companies.length > 0} />
          </Field>
          <Field label={t("website")} htmlFor="newCompanyWebsite" error={errors?.newCompanyWebsite}>
            <Input id="newCompanyWebsite" name="newCompanyWebsite" type="url" placeholder="https://" />
          </Field>
          <Field label={t("industry")} htmlFor="newCompanyIndustry" error={errors?.newCompanyIndustry}>
            <Input id="newCompanyIndustry" name="newCompanyIndustry" maxLength={100} />
          </Field>
          {companies.length > 0 && (
            <button
              type="button"
              onClick={() => setChoice(initialId)}
              className="justify-self-start text-sm text-blue-700 hover:underline sm:col-span-3"
            >
              {t("chooseExisting")}
            </button>
          )}
        </div>
      )}
    </div>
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
  companies: { id: string; name: string }[];
  isNew: boolean;
}) {
  const t = useTranslations("processForm");
  const tc = useTranslations("common");
  const { enums } = useMessages();
  const scale = {
    "1": tc("scaleLow", { value: 1 }),
    "2": "2",
    "3": "3",
    "4": "4",
    "5": tc("scaleHigh", { value: 5 }),
  };
  const [contractType, setContractType] = useState(initial.contractType);
  const [wfhPolicy, setWfhPolicy] = useState(initial.wfhPolicy);
  return (
    <ActionForm action={action} className="space-y-6">
      {(state) => {
        const err = (k: keyof ProcessFormValues) => state.fieldErrors?.[k];
        return (
          <>
      <Section title={t("offer")}>
        <Field label={t("jobTitle")} htmlFor="title" error={err("title")}>
          <Input id="title" name="title" required maxLength={200} defaultValue={initial.title} />
        </Field>
        <CompanyPicker companies={companies} initialId={initial.companyId} errors={state.fieldErrors} />
        <Field label={t("offerUrl")} htmlFor="offerUrl" error={err("offerUrl")}>
          <Input id="offerUrl" name="offerUrl" type="url" placeholder="https://" defaultValue={initial.offerUrl} />
        </Field>
        <Field label={t("source")} htmlFor="source" error={err("source")} hint={t("sourceHint")}>
          <Input id="source" name="source" list="source-list" maxLength={100} defaultValue={initial.source} />
          <datalist id="source-list">
            {[...SOURCE_SUGGESTIONS, t("sources.companyWebsite"), t("sources.referral"), t("sources.recruiter")].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        {isNew && (
          <Field label={t("currentStatus")} htmlFor="status" error={err("status")}>
            <Select id="status" name="status" defaultValue={initial.status} options={enums.status} />
          </Field>
        )}
        <Field label={t("appliedOn")} htmlFor="appliedAt" error={err("appliedAt")}>
          <Input id="appliedAt" name="appliedAt" type="date" defaultValue={initial.appliedAt} />
        </Field>
        <Field label={t("deadline")} htmlFor="deadline" error={err("deadline")}>
          <Input id="deadline" name="deadline" type="date" defaultValue={initial.deadline} />
        </Field>
      </Section>

      <Section title={t("conditions")}>
        <Field label={t("contractType")} htmlFor="contractType" error={err("contractType")}>
          <Select
            id="contractType"
            name="contractType"
            value={contractType}
            onChange={(e) => setContractType(e.target.value)}
            options={enums.contractType}
          />
        </Field>
        <Field label={t("contractTime")} htmlFor="contractTimeType" error={err("contractTimeType")}>
          <Select id="contractTimeType" name="contractTimeType" defaultValue={initial.contractTimeType} options={enums.contractTimeType} />
        </Field>
        <Field label={t("wfhPolicy")} htmlFor="wfhPolicy" error={err("wfhPolicy")}>
          <Select id="wfhPolicy" name="wfhPolicy" value={wfhPolicy} onChange={(e) => setWfhPolicy(e.target.value)} options={enums.wfhPolicy} />
        </Field>
        {wfhPolicy === "hybrid" && (
          <Field label={t("onSiteDays")} htmlFor="onSiteDaysPerWeek" error={err("onSiteDaysPerWeek")}>
            <Input id="onSiteDaysPerWeek" name="onSiteDaysPerWeek" type="number" min={0} max={7} defaultValue={initial.onSiteDaysPerWeek} />
          </Field>
        )}
        <Field label={t("location")} htmlFor="location" error={err("location")}>
          <Input id="location" name="location" maxLength={200} defaultValue={initial.location} />
        </Field>
        <Field label={t("contractStart")} htmlFor="contractStartDate" error={err("contractStartDate")} hint={t("contractStartHint")}>
          <Input id="contractStartDate" name="contractStartDate" type="date" defaultValue={initial.contractStartDate} />
        </Field>
        <Field label={t("contractEnd")} htmlFor="contractEndDate" error={err("contractEndDate")}>
          <Input id="contractEndDate" name="contractEndDate" type="date" defaultValue={initial.contractEndDate} />
        </Field>
      </Section>

      <Section title={t("compensation")}>
        {contractType === "freelance" ? (
          <>
            <Field label={t("dailyRateMin")} htmlFor="dailyRateMin" error={err("dailyRateMin")}>
              <MoneyInput name="dailyRateMin" defaultValue={initial.dailyRateMin} />
            </Field>
            <Field label={t("dailyRateMax")} htmlFor="dailyRateMax" error={err("dailyRateMax")} hint={t("rangeMaxHint")}>
              <MoneyInput name="dailyRateMax" defaultValue={initial.dailyRateMax} />
            </Field>
          </>
        ) : (
          <>
            <Field label={t("annualSalaryMin")} htmlFor="annualGrossSalaryMin" error={err("annualGrossSalaryMin")}>
              <MoneyInput name="annualGrossSalaryMin" defaultValue={initial.annualGrossSalaryMin} />
            </Field>
            <Field label={t("annualSalaryMax")} htmlFor="annualGrossSalaryMax" error={err("annualGrossSalaryMax")} hint={t("rangeMaxHint")}>
              <MoneyInput name="annualGrossSalaryMax" defaultValue={initial.annualGrossSalaryMax} />
            </Field>
          </>
        )}
        <Field label={t("currency")} htmlFor="currency" error={err("currency")}>
          <Input id="currency" name="currency" required maxLength={3} list="currency-list" defaultValue={initial.currency} className="uppercase" />
          <datalist id="currency-list">
            {["EUR", "USD", "GBP", "CHF"].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </Section>

      <Section title={t("notesSection")}>
        <Field label={t("priority")} htmlFor="priority" error={err("priority")}>
          <Select id="priority" name="priority" defaultValue={initial.priority} options={scale} placeholder="—" />
        </Field>
        <Field label={t("interest")} htmlFor="interest" error={err("interest")}>
          <Select id="interest" name="interest" defaultValue={initial.interest} options={scale} placeholder="—" />
        </Field>
        <Field label={t("description")} htmlFor="description" error={err("description")} className="sm:col-span-2" hint={t("descriptionHint")}>
          <Textarea id="description" name="description" rows={6} defaultValue={initial.description} />
        </Field>
        <Field label={t("notes")} htmlFor="notes" error={err("notes")} className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={4} defaultValue={initial.notes} />
        </Field>
      </Section>

      <FormMessage />
      <div className="flex gap-2">
        <SubmitButton>{isNew ? t("create") : t("saveChanges")}</SubmitButton>
      </div>
          </>
        );
      }}
    </ActionForm>
  );
}
