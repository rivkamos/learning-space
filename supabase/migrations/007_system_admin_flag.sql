-- Managing the system is now separate from the role inside a group, so one account can do both.
alter table profiles add column is_system_admin boolean not null default false;
alter table profiles drop constraint profiles_group_by_role;
alter table profiles drop constraint profiles_role_check;
update profiles set is_system_admin = true, role = 'student' where role = 'system_admin';
alter table profiles add constraint profiles_role_check check (role in ('group_admin', 'student'));
alter table profiles add constraint profiles_group_by_role check (role <> 'group_admin' or group_id is not null);
