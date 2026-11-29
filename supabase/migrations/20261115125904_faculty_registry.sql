-- Registry is controlled by administrators; profile.department is never authority.
create table public.faculty_registry (
 email text primary key check (email = lower(trim(email)) and email ~ '^[a-z0-9._%+-]+@rnsit[.]ac[.]in$'),
 full_name text not null check (length(trim(full_name)) between 1 and 200),
 department text not null,
 designation text not null default 'Faculty',
 is_hod boolean not null default false,
 user_id uuid unique references auth.users(id) on delete set null,
 approved_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
alter table public.faculty_registry enable row level security;
revoke all on public.faculty_registry from anon, authenticated;
grant select on public.faculty_registry to authenticated;
grant all on public.faculty_registry to service_role;
create policy "Faculty can read own registration" on public.faculty_registry for select to authenticated using (user_id=auth.uid());

-- Only service-role backend can link an account. Never trust profile email.
create function public.activate_faculty(p_email text, p_user_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r public.faculty_registry;
begin
 select * into r from public.faculty_registry where email=p_email for update;
 if not found or (r.user_id is not null and r.user_id<>p_user_id) then
   raise exception 'Registration missing or already linked';
 end if;
 if not exists(select 1 from auth.users where id=p_user_id and lower(email)=r.email) then
   raise exception 'Account email does not match registration';
 end if;
 update public.faculty_registry set user_id=p_user_id where email=r.email;
 update public.profiles set role='teacher',department=r.department,full_name=r.full_name where user_id=p_user_id;
 if not found then raise exception 'Profile missing'; end if;
 insert into public.teachers(user_id,full_name,email,department,designation)
 values(p_user_id,r.full_name,r.email,r.department,r.designation)
 on conflict(user_id) do update set full_name=excluded.full_name,email=excluded.email,department=excluded.department,designation=excluded.designation;
end $$;
revoke all on function public.activate_faculty(text,uuid) from public,anon,authenticated;
grant execute on function public.activate_faculty(text,uuid) to service_role;

-- HoDs can authorize future teachers only in their registered department.
-- This records approval; account invitation/linking is performed by the backend.
create function public.approve_department_faculty(p_email text,p_full_name text) returns void
language plpgsql security definer set search_path='' as $$
declare dept text;
begin
 select department into dept from public.faculty_registry where user_id=auth.uid() and is_hod;
 if dept is null then raise exception 'Only a registered HoD can add faculty' using errcode='42501'; end if;
 insert into public.faculty_registry(email,full_name,department,approved_by)
 values(lower(trim(p_email)),trim(p_full_name),dept,auth.uid());
end $$;
revoke all on function public.approve_department_faculty(text,text) from public,anon;
grant execute on function public.approve_department_faculty(text,text) to authenticated;

insert into public.faculty_registry(email,full_name,department,designation,is_hod) values
('kavimahesh@rnsit.ac.in','Dr. Kavi Mahesh','CSE','Distinguished Professor Former Director, IIIT Dharwad',false),
('hod.cse@rnsit.ac.in','Dr. Sampada K S','CSE','Professor & Head',true),
('girijamma.ha@rnsit.ac.in','Dr. Girijamma H A','CSE','Professor & Associate Head',false),
('hemanth.s@rnsit.ac.in','Dr. Hemanth S','CSE','Professor',false),
('bhavanishankar.k@rnsit.ac.in','Dr. Bhavanishankar K','CSE','Professor',false),
('aravindasrao@rnsit.ac.in','Dr. Aravinda Sridhara Rao','CSE','Professor',false),
('anjankumar.kn@rnsit.ac.in','Dr. Anjan Kumar K N','CSE','Professor',false),
('prasannakumar.m@rnsit.ac.in','Dr. Prasanna Kumar','CSE','Professor',false),
('bhagavathsingh.ts@rnsit.ac.in','Mr. T S Bhagavath Singh','CSE','Assoc. Prof.',false),
('prakasha.s@rnsit.ac.in','Dr. Prakasha S','CSE','Assoc. Prof.',false),
('vidya.y@rnsit.ac.in','Dr. Vidya Y','CSE','Assoc. Prof.',false),
('sahana.b@rnsit.ac.in','Dr. Sahana B','CSE','Assoc. Prof. & Associate Head',false),
('sanjay.p@rnsit.ac.in','Mr. Sanjay P Kallas','CSE','Asst. Prof.',false),
('rashmi.m@rnsit.ac.in','Ms. Rashmi M','CSE','Asst. Prof.',false),
('chethana.hr@rnsit.ac.in','Ms. Chethana H R','CSE','Asst. Prof.',false),
('mamathajajur.s@rnsit.ac.in','Ms. Mamatha Jajur S','CSE','Asst. Prof.',false),
('soumya.ng@rnsit.ac.in','Ms. Soumya N G','CSE','Asst. Prof.',false),
('yashasvi.bn@rnsit.ac.in','Ms. Yashasvi B N','CSE','Asst. Prof.',false),
('meenakshi.sj@rnsit.ac.in','Ms. Meenakshi S J','CSE','Asst. Prof.',false),
('savitha.t@rnsit.ac.in','Ms. Savitha T','CSE','Asst. Prof.',false),
('anupama@rnsit.ac.in','Ms. Anupama','CSE','Asst. Prof.',false),
('deepa.s@rnsit.ac.in','Ms. Deepa S','CSE','Asst. Prof.',false),
('chetanghatage@rnsit.ac.in','Mr. Chetan Ghatage','CSE','Asst. Prof.',false),
('ancythomas@rnsit.ac.in','Ms. Ancy Thomas','CSE','Asst. Prof.',false),
('pushpa.g@rnsit.ac.in','Ms. Pushpa G','CSE','Asst. Prof.',false),
('ambika.s@rnsit.ac.in','Ms. Ambika S','CSE','Asst. Prof.',false),
('sushmitha.s@rnsit.ac.in','Ms. Sushmitha S','CSE','Asst. Prof.',false),
('manjunath.gs@rnsit.ac.in','Mr. Manjunath G S','CSE','Asst. Prof.',false),
('vinutha.hd@rnsit.ac.in','Ms. Vinutha H D','CSE','Asst. Prof.',false),
('nalini.bm@rnsit.ac.in','MS. Nalini B M','CSE','Asst. Prof.',false),
('vinutha.h@rnsit.ac.in','Ms. Vinutha H','CSE','Asst. Prof.',false),
('meghana.g@rnsit.ac.in','Ms. Meghana G','CSE','Asst. Prof.',false),
('sushma.a@rnsit.ac.in','Ms. Sushma A','CSE','Asst. Prof.',false),
('jeevitha.m@rnsit.ac.in','Ms. Jeevitha M','CSE','Asst. Prof.',false),
('naveenkumar.bm@rnsit.ac.in','Mr. Naveen Kumar B M','CSE','Asst. Prof.',false),
('deepthidas.v@rnsit.ac.in','Ms. Deepthi Das V','CSE','Asst. Prof.',false),
('vinutaapatil@rnsit.ac.in','Ms. Vinuta A Patil','CSE','Asst. Prof.',false),
('jayashrihosur@rnsit.ac.in','Ms. Jayashri Hosur','CSE','Asst. Prof.',false),
('bhanupriya.p@rnsit.ac.in','Ms. Bhanupriya P','CSE','Asst. Prof.',false),
('karishma.m@rnsit.ac.in','Ms. Karishma M','CSE','Asst. Prof.',false),
('divya.mv@rnsit.ac.in','Ms. Divya M V','CSE','Asst. Prof.',false),
('saadqamar@rnsit.ac.in','Mr. Saad Qamar','CSE','Asst. Prof.',false),
('nikhil.ny@rnsit.ac.in','Mr. Nikhil N Y','CSE','Asst. Prof.',false),
('prakruthiprakashrao@rnsit.ac.in','Ms. Prakruthi Prakash Rao','CSE','Asst. Prof.',false),
('poornima.rm@rnsit.ac.in','Ms. Poornima R M','CSE','Asst. Prof.',false),
('shruthishravan@rnsit.ac.in','Ms. Shruthi Shravan','CSE','Asst. Prof.',false),
('gayathri.rs@rnsit.ac.in','Ms. Gayathri R S','CSE','Asst. Prof.',false),
('supriya.mc@rnsit.ac.in','Ms. Supriya M C','CSE','Asst. Prof.',false),
('shankyrani@rnsit.ac.in','Ms. Shanky Rani','CSE','Asst. Prof.',false),
('priyanka.hv@rnsit.ac.in','Ms. Priyanka H V','CSE','Asst. Prof.',false),
('smitha.ms@rnsit.ac.in','Mrs. Smitha M S','CSE','Asst. Prof.',false),
('chaithanya.ks@rnsit.ac.in','Ms. Chaithanya K S','CSE','Asst. Prof.',false),
('ramya.t@rnsit.ac.in','Ms. Ramya T','CSE','Teaching Assistant',false),
('arpitha.mk@rnsit.ac.in','Ms. Arpitha M K','CSE','Teaching Assistant',false);
