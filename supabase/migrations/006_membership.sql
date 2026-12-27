-- A student removed from her group keeps her account with no group, so what she added stays.
alter table profiles drop constraint profiles_check;
alter table profiles add constraint profiles_group_by_role check (
  (role = 'system_admin' and group_id is null)
  or (role = 'group_admin' and group_id is not null)
  or role = 'student'
);
