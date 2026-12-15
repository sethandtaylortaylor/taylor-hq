-- A household adult can add another adult who does not sign in yet
-- (a second earner) as well as children. Neither gets a login here.
drop policy if exists mem_insert_child on public.members;
create policy mem_insert on public.members for insert to authenticated
  with check (
    app.is_adult(household_id)
    and user_id is null
    and role in ('adult', 'child')
  );
