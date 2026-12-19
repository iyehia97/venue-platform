import { requireAdmin } from '@/lib/auth';

interface Log { id: number; actor_id: string | null; actor_role: string; action: string; entity_type: string; entity_id: string | null; payload: Record<string, unknown>; created_at: string }

export default async function AuditAdmin() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(300);
  return (
    <div className="stack">
      <h1>Audit log</h1>
      <table>
        <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
        <tbody>
          {((data ?? []) as Log[]).map((l) => (
            <tr key={l.id}>
              <td>{new Date(l.created_at).toLocaleString('en-GB')}</td>
              <td>{l.actor_role}<br /><span className="muted">{l.actor_id?.slice(0, 8)}</span></td>
              <td>{l.action}</td><td>{l.entity_type} {l.entity_id?.slice(0, 8)}</td>
              <td><code style={{ fontSize: 12 }}>{JSON.stringify(l.payload)}</code></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
