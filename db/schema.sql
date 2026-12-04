-- One row per passage of a help article. 384 = the size of bge-small-en-v1.5's vectors.
create extension if not exists vector;

create table if not exists passages (
  id          text primary key,          -- <article slug>#<passage number>, e.g. refund-policy#2
  article     text not null,             -- article slug
  title       text not null,
  category    text not null,
  ord         int  not null,             -- position of the passage in its article
  sentences   jsonb not null,            -- the passage split into sentences, so answers can point at exact ones
  embedding   vector(384) not null
);

-- 35 articles make a few hundred rows: an exact scan is fast enough, so no approximate index.
