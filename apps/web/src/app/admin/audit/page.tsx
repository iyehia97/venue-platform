import { Ltr } from '@/components/Ltr';
import { requireAdmin } from '@/lib/auth';
import { getI18n, labelOr } from '@/lib/i18n';

interface Log { id: number; actor_id: string | null; actor_role: string; action: string; entity_type: string; entity_id: string | null; payload: Record<string, unknown>; created_at: string }

export default async function AuditAdmin() {
  const { supabase } = await requireAdmin();
  const { t, locale, dateTime } = await getI18n();
  const { data } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(300);
  return (
    <div className="stack">
      <h1>{t('nav.auditLog')}</h1>
      <table>
        <thead><tr><th>{t('common.loggedAt')}</th><th>{t('admin.actor')}</th><th>{t('admin.action')}</th><th>{t('admin.entity')}</th><th>{t('admin.details')}</th></tr></thead>
        <tbody>
          {((data ?? []) as Log[]).map((l) => (
            <tr key={l.id}>
              <td>{dateTime(l.created_at)}</td>
              <td>{labelOr(locale, `actor.${l.actor_role}`, l.actor_role)}<br /><span className="muted"><Ltr>{l.actor_id?.slice(0, 8)}</Ltr></span></td>
              <td>{labelOr(locale, `auditAction.${l.action.replaceAll('.', '_')}`, l.action)}<br /><span className="muted"><Ltr>{l.action}</Ltr></span></td>
              <td>{labelOr(locale, `auditEntity.${l.entity_type}`, l.entity_type)} <Ltr>{l.entity_id?.slice(0, 8)}</Ltr></td>
              <td><code dir="ltr" style={{ fontSize: 12 }}>{JSON.stringify(l.payload)}</code></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
