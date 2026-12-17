insert into branches (name, slug) values
  ('كوم حمادة', 'komhamada'),
  ('دمنهور', 'damanhour');

insert into committees (branch_id, code, kind)
select b.id, c.code, c.kind::committee_kind
from branches b
cross join (values
  ('HR', 'committee'), ('PR', 'committee'), ('FR', 'committee'),
  ('OC', 'committee'), ('MB', 'committee'), ('Marketing', 'committee'),
  ('PC', 'committee'), ('Pharmacy', 'pharmacy')
) as c(code, kind);
