#!/usr/bin/env bash
# Concurrent approvals must never exceed slot capacity.
# Bloom Coffee House: 20 guests per slot. Three pending requests of 8 guests are
# approved by three parallel sessions; exactly two may succeed.
set -euo pipefail
read -r -a PSQL <<< "$PSQL_CMD"
q() { "${PSQL[@]}" -At -c "$1"; }

D=$(q "select tests.d(4)")
IDS=()
for n in 4 5 6; do
  U=$(q "select tests.new_user('conc$n@test.local', 'Conc $n')")
  ID=$(q "select tests.login('$U'); select (public.create_reservation('b4000000-0000-4000-8000-000000000002', '$D', '11:00', 8, 'Conc $n', '+20100000020$n', 'conc-key-$n', true)).id" | tail -1)
  IDS+=("$ID")
done

for ID in "${IDS[@]}"; do
  ( "${PSQL[@]}" -At -c "begin; select tests.login('a0000000-0000-4000-8000-000000000002'); select (public.approve_reservation('$ID')).status; select pg_sleep(0.5); commit;" > /tmp/conc_$ID.out 2>&1 || true ) &
done
wait

APPROVED=$(q "select count(*) from public.reservations where id in ('${IDS[0]}','${IDS[1]}','${IDS[2]}') and status = 'approved'")
FULL=$(grep -l 'ERROR:  slot_full' /tmp/conc_*.out | wc -l)
rm -f /tmp/conc_*.out
if [ "$APPROVED" = "2" ] && [ "$FULL" = "1" ]; then
  echo "ok - concurrent approvals respect capacity (2 approved, 1 rejected with slot_full)"
else
  echo "FAIL - concurrent approvals: approved=$APPROVED slot_full=$FULL"; exit 1
fi
