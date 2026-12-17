insert into branches (name, slug, is_main) values
  ('كوم حمادة', 'komhamada', true),
  ('دمنهور', 'damanhour', false);

insert into discount_offers (provider, offer, sort_order) values
  ('مركز غنيم للاسنان - مركز د محمد رمضان', 'الكشف مجانا', 1),
  ('مركز غنيم للاسنان - مركز د محمد رمضان', 'حشو العصب خصم 25%', 2),
  ('مركز غنيم للاسنان - مركز د محمد رمضان', 'باقي الخدمات خصم 30%', 3),
  ('صيدليات فياض', 'الادوية المحلية خصم 15%', 4),
  ('صيدليات فياض', 'الادوية المستوردة خصم 7%', 5),
  ('معمل عناية', 'خصم 50%', 6),
  ('مركز تسلا للاشعة', 'خصم 50%', 7),
  ('مركز علاجك طبيعي', 'خصم 50%', 8),
  ('تقى للبصريات', 'خصم 25%', 9),
  ('د احمد زيدان - جراحة تجميل - مستشفي المبرة', 'خصم 50%', 10),
  ('باقي العيادات', 'خصم 50%', 11);

insert into committees (branch_id, code, kind)
select b.id, c.code, c.kind::committee_kind
from branches b
cross join (values
  ('HR', 'committee'), ('PR', 'committee'), ('FR', 'committee'),
  ('OC', 'committee'), ('MB', 'committee'), ('Marketing', 'committee'),
  ('PC', 'committee'), ('Pharmacy', 'pharmacy')
) as c(code, kind);
