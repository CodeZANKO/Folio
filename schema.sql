create table public.shelf (
 owner uuid default auth.uid() references auth.users on delete cascade,
 book_id text check(length(book_id) between 1 and 500),
 book jsonb not null check(jsonb_typeof(book)='object' and octet_length(book::text)<32000 and book->>'id'=book_id),
 saved_at timestamptz default now(),primary key(owner,book_id));
create table public.reviews(
 owner uuid default auth.uid() references auth.users on delete cascade,
 book_id text check(length(book_id) between 1 and 500),
 stars smallint not null check(stars between 1 and 5),
 body text not null default '' check(length(body)<=1200),
 created_at timestamptz default now(), primary key(owner,book_id));
create index reviews_by_book on public.reviews(book_id,created_at desc);
alter table public.shelf enable row level security;
alter table public.reviews enable row level security;
revoke all on public.shelf,public.reviews from anon,authenticated;
grant select,insert,update,delete on public.shelf,public.reviews to authenticated;
grant select(book_id,stars,body,created_at) on public.reviews to anon;
create policy "own shelf" on public.shelf for all to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
create policy "read feedback" on public.reviews for select to anon,authenticated using (true);
create policy "write feedback" on public.reviews for insert to authenticated with check ((select auth.uid())=owner);
create policy "edit feedback" on public.reviews for update to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
create policy "remove feedback" on public.reviews for delete to authenticated using ((select auth.uid())=owner);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('reading','reading',false,26214400,array['application/pdf','application/epub+zip','text/plain']);
create policy "own documents" on storage.objects for all to authenticated using(bucket_id='reading' and (storage.foldername(name))[1]=(select auth.uid()::text)) with check(bucket_id='reading' and (storage.foldername(name))[1]=(select auth.uid()::text));
