import { getI18n } from '@/lib/i18n';

export async function BranchPicker({ branches, current, path }: { branches: { id: string; name: string }[]; current: string; path: string }) {
  const { t } = await getI18n();
  return (
    <form method="get" action={path} className="row">
      <label>{t('common.venue')}
        <select name="branch" defaultValue={current}>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <button className="btn secondary">{t('nav.switchVenue')}</button>
    </form>
  );
}
