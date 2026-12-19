export function BranchPicker({ branches, current, path }: { branches: { id: string; name: string }[]; current: string; path: string }) {
  return (
    <form method="get" action={path} className="row">
      <label>Venue
        <select name="branch" defaultValue={current}>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <button className="btn secondary">Switch</button>
    </form>
  );
}
