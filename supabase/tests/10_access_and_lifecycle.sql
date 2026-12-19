-- =============================================================================
-- Business-rule and security tests. Run with scripts/test-db.sh
-- =============================================================================
\set ON_ERROR_STOP on
\set admin    '''a0000000-0000-4000-8000-000000000001'''
\set owner    '''a0000000-0000-4000-8000-000000000002'''
\set staff    '''a0000000-0000-4000-8000-000000000003'''
\set owner2   '''a0000000-0000-4000-8000-000000000004'''
\set customer '''a0000000-0000-4000-8000-000000000005'''
\set nile     '''b4000000-0000-4000-8000-000000000001'''
\set bloom    '''b4000000-0000-4000-8000-000000000002'''
\set copper   '''b4000000-0000-4000-8000-000000000005'''

-- Extra customers for capacity tests (created as superuser)
select tests.new_user('c1@test.local', 'Cust One') as c1 \gset
select tests.new_user('c2@test.local', 'Cust Two') as c2 \gset
select tests.new_user('c3@test.local', 'Cust Three') as c3 \gset
select tests.d(3) as d3 \gset

-- ---------------------------------------------------------------------------
-- Public access (anon)
-- ---------------------------------------------------------------------------
select tests.login(null);
select tests.ok((select count(*) from public.branches) = 6, 'anon sees the 6 published branches');
select tests.ok((select count(*) from public.menu_items) > 0, 'anon can read menus');
select tests.throws('select * from public.merchants', '42501', 'anon cannot read merchants');
select tests.throws('select * from public.reservations', '42501', 'anon cannot read reservations');
select tests.throws($$select public.create_reservation('b4000000-0000-4000-8000-000000000001', current_date + 3, '19:00', 2, 'X Y', '+20100000000', 'anon-key-123', true)$$,
  '42501', 'anon cannot call create_reservation');
select tests.ok((select count(*) from public.search_venues(p_category_slug => 'restaurants')) = 2, 'search by category');
select tests.ok((select count(*) from public.search_venues(p_query => 'seafood')) = 1, 'search by cuisine text');
select tests.ok((select name from public.search_venues(p_sort => 'price_asc') limit 1) = 'Bloom Coffee House - Maadi', 'sort by price ascending');
select tests.ok((select count(*) from public.search_venues(p_family_friendly => true)) = 3, 'family-friendly filter');
select tests.ok((select count(*) from public.get_available_slots(:nile, :'d3'::date, 2) where is_available) > 0, 'slots are available on a future date');
reset role;

-- Draft branch is hidden from the public
update public.venue_brands set status = 'draft' where id = 'b3000000-0000-4000-8000-000000000003';
select tests.login(null);
select tests.ok((select count(*) from public.branches) = 5, 'draft brand hides its branch from anon');
reset role;
update public.venue_brands set status = 'published' where id = 'b3000000-0000-4000-8000-000000000003';

-- ---------------------------------------------------------------------------
-- Reservation creation (customer)
-- ---------------------------------------------------------------------------
select tests.login(:customer);
select (public.create_reservation(:nile, :'d3'::date, '20:00', 4, 'Salma Hassan', '+201000000005',
        'key-0000001', true, 'outdoor', 'Window table please')).id as r1 \gset
select tests.ok((select status from public.reservations where id = :'r1') = 'pending', 'new reservation is pending');
select tests.ok((select reference ~ '^R-[A-Z2-9]{8}$' from public.reservations where id = :'r1'), 'reference has expected format');
select tests.ok((select count(*) from public.reservation_status_history where reservation_id = :'r1') = 1, 'history row written');
select tests.ok((select count(*) from public.notifications where type = 'reservation_submitted') = 1, 'customer notified of submission');

-- idempotent retry
select tests.ok((public.create_reservation(:nile, :'d3'::date, '20:00', 4, 'Salma Hassan', '+201000000005',
        'key-0000001', true)).id = :'r1', 'same idempotency key returns the same reservation');
select tests.ok((select count(*) from public.reservations) = 1, 'no duplicate row created on retry');

select tests.throws(format($$select public.create_reservation(%L, %L::date, '20:00', 2, 'Salma Hassan', '+201000000005', 'key-0000002', true)$$, :nile, :'d3'),
  'duplicate_reservation', 'second request for same slot rejected');
select tests.throws(format($$select public.create_reservation(%L, current_date - 1, '20:00', 2, 'Salma Hassan', '+201000000005', 'key-0000003', true)$$, :nile),
  'date_in_past', 'past date rejected');
select tests.throws(format($$select public.create_reservation(%L, %L::date, '21:00', 40, 'Salma Hassan', '+201000000005', 'key-0000004', true)$$, :nile, :'d3'),
  'invalid_party_size', 'party above max rejected');
select tests.throws(format($$select public.create_reservation(%L, %L::date, '21:00', 0, 'Salma Hassan', '+201000000005', 'key-0000005', true)$$, :nile, :'d3'),
  'invalid_party_size', 'party of zero rejected');
select tests.throws(format($$select public.create_reservation(%L, %L::date, '05:00', 2, 'Salma Hassan', '+201000000005', 'key-0000006', true)$$, :nile, :'d3'),
  'slot_unavailable', 'time outside availability rejected');
select tests.throws(format($$select public.create_reservation(%L, %L::date, '21:15', 2, 'Salma Hassan', '+201000000005', 'key-0000007', true)$$, :nile, :'d3'),
  'slot_unavailable', 'time not on a slot boundary rejected');
select tests.throws(format($$select public.create_reservation(%L, %L::date, '21:00', 2, 'Salma Hassan', '+201000000005', 'key-0000008', false)$$, :nile, :'d3'),
  'policy_not_acknowledged', 'policy acknowledgement required');
select tests.throws(format($$select public.create_reservation(%L, %L::date + 200, '21:00', 2, 'Salma Hassan', '+201000000005', 'key-0000009', true)$$, :nile, :'d3'),
  'too_far_ahead', 'beyond advance booking window rejected');
select tests.throws(format($$select public.create_reservation(%L, %L::date, '21:00', 2, 'Salma Hassan', '+201000000005', 'key-0000010', true, 'outdoor')$$,
  'b4000000-0000-4000-8000-000000000003', :'d3'), 'seating_unavailable', 'outdoor seating not offered');

-- direct writes are blocked
select tests.throws(format($$update public.reservations set status = 'approved' where id = %L$$, :'r1'), '42501', 'customer cannot update reservations directly');
select tests.throws($$insert into public.reservations (reference) values ('x')$$, '42501', 'customer cannot insert reservations directly');
select tests.throws(format($$select public.approve_reservation(%L)$$, :'r1'), 'reservation_not_found', 'customer cannot approve own reservation');
select tests.throws($$update public.profiles set status = 'active'$$, '42501', 'customer cannot change own account status');
reset role;

-- Closed date exception
insert into public.availability_exceptions (branch_id, exception_date, is_closed, reason)
values (:nile, :'d3'::date + 1, true, 'Private event');
select tests.login(:customer);
select tests.throws(format($$select public.create_reservation(%L, %L::date + 1, '20:00', 2, 'Salma Hassan', '+201000000005', 'key-0000011', true)$$, :nile, :'d3'),
  'slot_unavailable', 'blocked date rejected');
reset role;

-- ---------------------------------------------------------------------------
-- Tenant isolation
-- ---------------------------------------------------------------------------
select tests.login(:owner2);
select tests.ok((select count(*) from public.reservations where id = :'r1') = 0, 'other merchant cannot see reservation');
select tests.throws(format($$select public.approve_reservation(%L)$$, :'r1'), 'reservation_not_found', 'other merchant cannot approve');
select tests.ok((select count(*) from public.merchants) = 2, 'owner2 sees only own merchants');
update public.branches set name = 'Hacked' where id = :nile;
reset role;
select tests.ok((select name from public.branches where id = :nile) = 'Nile Ember - Zamalek', 'other merchant cannot edit branch');

select tests.login(:owner);
select tests.ok((select count(*) from public.notifications where type = 'reservation_new_request') = 1, 'owner notified of new request');
reset role;

-- ---------------------------------------------------------------------------
-- Staff branch restrictions
-- ---------------------------------------------------------------------------
select tests.login(:customer);
select (public.create_reservation(:bloom, :'d3'::date, '10:00', 2, 'Salma Hassan', '+201000000005', 'key-0000020', true)).id as rbloom \gset
reset role;

select tests.login(:staff);
select tests.ok((select count(*) from public.reservations where id = :'rbloom') = 0, 'staff cannot see unassigned branch reservation');
select tests.throws(format($$select public.approve_reservation(%L)$$, :'rbloom'), 'reservation_not_found', 'staff cannot approve unassigned branch');
select tests.ok((select count(*) from public.notifications where type = 'reservation_new_request') = 1, 'staff notified only for assigned branch');
update public.branches set description = 'staff edit' where id = :nile;
reset role;
select tests.ok((select description from public.branches where id = :nile) <> 'staff edit', 'staff cannot edit venue details');

select tests.login(:staff);
select tests.ok((public.approve_reservation(:'r1')).status = 'approved', 'assigned staff approves reservation');
select tests.throws(format($$select public.approve_reservation(%L)$$, :'r1'), 'invalid_transition', 'cannot approve twice');
reset role;
select tests.ok((select changed_by from public.reservation_status_history where reservation_id = :'r1' and to_status = 'approved') = :staff, 'history records who approved');
select tests.ok((select count(*) from public.audit_logs where entity_id = :'r1' and action = 'reservation.approved') = 1, 'approval audited');

-- ---------------------------------------------------------------------------
-- Capacity (Copper & Oak: 16 guests per slot)
-- ---------------------------------------------------------------------------
select tests.login(:'c1');
select (public.create_reservation(:copper, :'d3'::date, '20:00', 8, 'Cust One', '+201000000101', 'cap-000001', true)).id as k1 \gset
select tests.login(:'c2');
select (public.create_reservation(:copper, :'d3'::date, '20:00', 8, 'Cust Two', '+201000000102', 'cap-000002', true)).id as k2 \gset
select tests.login(:'c3');
select (public.create_reservation(:copper, :'d3'::date, '20:00', 8, 'Cust Three', '+201000000103', 'cap-000003', true)).id as k3 \gset
select tests.login(:owner2);
select public.approve_reservation(:'k1');
select public.approve_reservation(:'k2');
select tests.throws(format($$select public.approve_reservation(%L)$$, :'k3'), 'slot_full', 'approval beyond capacity blocked');
select tests.ok((select remaining_capacity from public.get_available_slots(:copper, :'d3'::date, 2) where slot_time = '20:00') = 0, 'slot shows zero remaining');
select tests.throws(format($$select public.reject_reservation(%L, '  ')$$, :'k3'), 'reason_required', 'reject requires a reason');
select tests.ok((public.reject_reservation(:'k3', 'Fully booked')).status = 'rejected', 'merchant rejects with reason');
select tests.throws(format($$select public.approve_reservation(%L)$$, :'k3'), 'invalid_transition', 'rejected is terminal');
reset role;
select tests.login(:customer);
select tests.throws(format($$select public.create_reservation(%L, %L::date, '20:00', 2, 'Salma Hassan', '+201000000005', 'cap-000004', true)$$, :copper, :'d3'),
  'slot_full', 'new request on a full slot rejected');
reset role;

-- ---------------------------------------------------------------------------
-- Cancellation
-- ---------------------------------------------------------------------------
select tests.login(:customer);
select tests.ok((public.cancel_reservation(:'rbloom', 'Plans changed')).status = 'cancelled', 'customer cancels pending reservation');
select tests.throws(format($$select public.cancel_reservation(%L)$$, :'rbloom'), 'invalid_transition', 'cannot cancel twice');
reset role;

-- move approved reservation r1 to within the cancellation cutoff
update public.reservations set starts_at = now() + interval '60 minutes', ends_at = now() + interval '3 hours' where id = :'r1';
select tests.login(:customer);
select tests.throws(format($$select public.cancel_reservation(%L)$$, :'r1'), 'cancellation_window_closed', 'late customer cancellation blocked');
reset role;

select tests.login(:owner2);
select tests.throws(format($$select public.cancel_reservation(%L, null)$$, :'k1'), 'reason_required', 'merchant cancellation requires reason');
select tests.ok((public.cancel_reservation(:'k1', 'Kitchen closed')).status = 'cancelled', 'merchant cancels approved reservation');
reset role;
select tests.login(:'c1');
select tests.ok((select count(*) from public.notifications where type = 'reservation_cancelled') = 1, 'customer notified of merchant cancellation');
reset role;

-- ---------------------------------------------------------------------------
-- Check-in, completion, review
-- ---------------------------------------------------------------------------
update public.reservations
   set reservation_date = (now() at time zone 'Africa/Cairo')::date,
       starts_at = now() + interval '20 minutes', ends_at = now() + interval '2 hours'
 where id = :'r1';
select tests.login(:customer);
select tests.throws(format($$select public.submit_review(%L, 5, 'great')$$, :'r1'), 'review_not_eligible', 'cannot review before completion');
reset role;
select tests.login(:staff);
select tests.throws(format($$select public.complete_reservation(%L)$$, :'r1'), 'invalid_transition', 'cannot complete before check-in');
select tests.throws(format($$select public.mark_no_show(%L)$$, :'r1'), 'no_show_too_early', 'no-show before grace period blocked');
select tests.ok((public.check_in_reservation(:'r1')).status = 'checked_in', 'staff checks in guest');
select tests.ok((public.complete_reservation(:'r1')).status = 'completed', 'staff completes reservation');
reset role;
select tests.login(:customer);
select tests.ok((public.submit_review(:'r1', 4, 'Lovely evening')).rating = 4, 'customer reviews completed visit');
select tests.throws(format($$select public.submit_review(%L, 5, 'again')$$, :'r1'), 'duplicate_review', 'one review per reservation');
select tests.throws(format($$select public.submit_review(%L, 5, 'x')$$, :'k2'), 'reservation_not_found', 'cannot review someone else''s reservation');
reset role;
select tests.ok((select rating_count from public.branches where id = :nile) = 3, 'branch rating count updated');

-- No-show after grace period
update public.reservations set starts_at = now() - interval '45 minutes', ends_at = now() + interval '1 hour' where id = :'k2';
select tests.login(:owner2);
select tests.ok((public.mark_no_show(:'k2')).status = 'no_show', 'no-show recorded after grace period');
reset role;

-- ---------------------------------------------------------------------------
-- Modification requests
-- ---------------------------------------------------------------------------
select tests.login(:customer);
select (public.create_reservation(:nile, :'d3'::date, '14:00', 2, 'Salma Hassan', '+201000000005', 'mod-000001', true)).id as m1 \gset
select tests.throws(format($$select public.request_reservation_modification(%L, null, null, 4)$$, :'m1'), 'invalid_transition', 'pending reservation cannot be modified');
reset role;
select tests.login(:owner);
select public.approve_reservation(:'m1');
reset role;
select tests.login(:customer);
select (public.request_reservation_modification(:'m1', null, null, 6)).id as mod1 \gset
select tests.ok((select party_size from public.reservations where id = :'m1') = 2, 'original kept until modification approved');
select tests.throws(format($$select public.request_reservation_modification(%L, null, null, 5)$$, :'m1'), 'modification_pending', 'only one open modification');
select tests.throws(format($$select public.request_reservation_modification(%L, %L::date, null, null)$$, :'m1', :'d3'), 'modification_pending', 'still blocked while one is open');
reset role;
select tests.login(:owner);
select tests.ok((public.decide_reservation_modification(:'mod1', true)).party_size = 6, 'merchant approves modification');
reset role;
select tests.login(:customer);
select (public.request_reservation_modification(:'m1', :'d3'::date, '15:00', null)).id as mod2 \gset
reset role;
select tests.login(:owner);
select tests.throws(format($$select public.decide_reservation_modification(%L, false)$$, :'mod2'), 'reason_required', 'rejecting a change needs a reason');
select public.decide_reservation_modification(:'mod2', false, 'Fully booked at 15:00');
reset role;
select tests.ok((select reservation_time from public.reservations where id = :'m1') = '14:00', 'rejected modification leaves reservation unchanged');
select tests.login(:customer);
select tests.ok((select count(*) from public.notifications where type in ('modification_approved', 'modification_rejected')) = 2, 'customer notified of modification decisions');
reset role;

-- ---------------------------------------------------------------------------
-- Expiry job & reminders
-- ---------------------------------------------------------------------------
select tests.login(:customer);
select (public.create_reservation(:nile, :'d3'::date, '16:00', 2, 'Salma Hassan', '+201000000005', 'exp-000001', true)).id as e1 \gset
reset role;
update public.reservations set starts_at = now() + interval '10 minutes' where id = :'e1';
select tests.ok(public.expire_pending_reservations() = 1, 'expiry job expires one pending request');
select tests.ok((select status from public.reservations where id = :'e1') = 'expired', 'pending request past cutoff is expired');
update public.reservations set starts_at = now() + interval '2 hours' where id = :'m1';
select tests.ok(public.send_reservation_reminders(3) = 1, 'reminder sent for upcoming approved reservation');
select tests.ok(public.send_reservation_reminders(3) = 0, 'reminder not sent twice');

-- ---------------------------------------------------------------------------
-- Rate limiting
-- ---------------------------------------------------------------------------
update public.platform_settings set value = '2' where key = 'reservation_rate_limit_per_hour';
select tests.login(:'c3');
select public.create_reservation(:nile, :'d3'::date, '17:00', 2, 'Cust Three', '+201000000103', 'rl-0000001', true);
select tests.throws(format($$select public.create_reservation(%L, %L::date, '17:30', 2, 'Cust Three', '+201000000103', 'rl-0000002', true)$$, :nile, :'d3'),
  'rate_limited', 'rate limit enforced');
reset role;
update public.platform_settings set value = '5' where key = 'reservation_rate_limit_per_hour';

-- ---------------------------------------------------------------------------
-- Merchant management & admin
-- ---------------------------------------------------------------------------
select tests.login(:owner);
select tests.throws(format($$update public.branches set status = 'suspended' where id = %L$$, :nile), '42501', 'merchant cannot suspend a venue');
update public.branches set description = 'Updated by owner' where id = :nile;
select tests.ok((select description from public.branches where id = :nile) = 'Updated by owner', 'owner edits venue details');
select tests.throws($$update public.branches set is_featured = true$$, '42501', 'merchant cannot feature itself');
select tests.throws($$select public.admin_set_merchant_status('b1000000-0000-4000-8000-000000000003', 'approved')$$, 'forbidden', 'non-admin cannot approve merchants');
select tests.throws(format($$select public.add_merchant_user('b1000000-0000-4000-8000-000000000001', 'c1@test.local', 'staff', array[%L]::uuid[])$$, :copper),
  'forbidden', 'cannot assign staff to another merchant''s branch');
select tests.ok((public.add_merchant_user('b1000000-0000-4000-8000-000000000001', 'c1@test.local', 'staff', array[:bloom]::uuid[])).role = 'staff', 'owner adds staff');
reset role;
select tests.login(:staff);
select tests.throws($$select public.add_merchant_user('b1000000-0000-4000-8000-000000000001', 'c2@test.local', 'staff')$$, 'forbidden', 'staff cannot manage team');
reset role;

select tests.login(:admin);
select tests.ok((public.admin_set_merchant_status('b1000000-0000-4000-8000-000000000003', 'approved')).status = 'approved', 'admin approves merchant');
select tests.ok((select count(*) from public.audit_logs where action = 'merchant.status_changed') = 1, 'admin action audited');
select tests.ok((select count(*) from public.reservations) >= 8, 'admin sees all reservations');
select public.admin_set_branch_status(:copper, 'suspended', 'Inspection');
reset role;
select tests.login(null);
select tests.ok((select count(*) from public.branches where id = :copper) = 0, 'suspended venue hidden from public');
reset role;

-- ---------------------------------------------------------------------------
-- Favorites
-- ---------------------------------------------------------------------------
select tests.login(:customer);
insert into public.favorites (user_id, branch_id) values (:customer, :nile);
select tests.throws(format($$insert into public.favorites (user_id, branch_id) values (%L, %L)$$, :'c1', :bloom), '42501', 'cannot add favorites for another user');
select tests.ok((select count(*) from public.favorites) = 1, 'customer sees own favorites');
reset role;
select tests.login(:'c1');
select tests.ok((select count(*) from public.favorites) = 0, 'favorites are private');
reset role;

\echo 'ALL DATABASE TESTS PASSED'
