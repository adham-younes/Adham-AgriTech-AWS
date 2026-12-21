import { isScoutingCategory, scoutingCategories, type ScoutingDetails } from '@/lib/scouting/visit';

export function ScoutingVisitDetails({ visit, language }: { visit: ScoutingDetails; language: 'ar' | 'en' }) {
  const ar = language === 'ar';
  const category = isScoutingCategory(visit.category) ? scoutingCategories[visit.category][language] : null;
  const action = typeof visit.action_taken === 'string' && visit.action_taken;
  const date = typeof visit.follow_up_on === 'string' ? visit.follow_up_on : '';
  const followUp = date ? Date.parse(date + 'T00:00:00Z') : NaN;
  if (!category && !action && !Number.isFinite(followUp)) return null;

  return (
    <dl className="grid gap-3 border-t pt-3 text-sm sm:grid-cols-2">
      {category && <div>
        <dt className="text-muted-foreground">{ar ? 'موضوع المعاينة' : 'Visit category'}</dt>
        <dd>{category}</dd>
      </div>}
      {Number.isFinite(followUp) && <div>
        <dt className="text-muted-foreground">{ar ? 'موعد المتابعة' : 'Follow-up date'}</dt>
        <dd><time dateTime={date}>{new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(followUp)}</time></dd>
      </div>}
      {action && <div className="sm:col-span-2">
        <dt className="text-muted-foreground">{ar ? 'الإجراء المتخذ' : 'Action taken'}</dt>
        <dd className="whitespace-pre-wrap break-words" dir="auto">{action}</dd>
      </div>}
    </dl>
  );
}

export function ScoutingFollowUpFields({ observedOn, language }: { observedOn: string; language: 'ar' | 'en' }) {
  const ar = language === 'ar';
  const control = 'mt-1 block min-h-11 w-full rounded-md border bg-background p-2 text-base';
  return (
    <fieldset className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
      <legend className="px-1 font-medium">{ar ? 'تفاصيل المتابعة (اختيارية)' : 'Follow-up details (optional)'}</legend>
      <label htmlFor="scouting-category">
        {ar ? 'موضوع المعاينة' : 'Visit category'}
        <select id="scouting-category" name="category" className={control} defaultValue="">
          <option value="">{ar ? 'اختر موضوعًا عند الحاجة' : 'Choose a category if relevant'}</option>
          {Object.entries(scoutingCategories).map(([key, labels]) => <option key={key} value={key}>{labels[language]}</option>)}
        </select>
      </label>
      <label htmlFor="scouting-follow-up">
        {ar ? 'موعد المتابعة' : 'Follow-up date'}
        <input id="scouting-follow-up" name="follow_up_on" type="date" min={observedOn || undefined} className={control}/>
      </label>
      <label className="sm:col-span-2" htmlFor="scouting-action">
        {ar ? 'الإجراء المتخذ أثناء الزيارة' : 'Action taken during the visit'}
        <textarea id="scouting-action" name="action_taken" rows={3} maxLength={500} dir="auto" className={control}/>
      </label>
    </fieldset>
  );
}
