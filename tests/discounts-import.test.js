import test from 'node:test';
import assert from 'node:assert/strict';
import { extractMembers, toSql } from '../scripts/import-discounts.mjs';

test('extractMembers reads the array out of site.html-like html', () => {
  const html = `<script>
        const members = [
    {
        "id": 1,
        "name": "أحمد",
        "position": "president",
        "familyMembers": ["أ", "ب"]},
    {
        id: 2,
        name: "سارة",
        familyMembers: [],
        discount: "50%"},
];
</script>`;
  const members = extractMembers(html);
  assert.equal(members.length, 2);
  assert.equal(members[0].name, 'أحمد');
  assert.equal(members[1].discount, '50%');
});

test('toSql escapes quotes and keeps legacy ids', () => {
  const sql = toSql([{ id: 1, name: "أحمد's", position: 'president', familyMembers: ['a', "b'c"] }]);
  assert.match(sql, /legacy_id/);
  assert.match(sql, /أحمد''s/);
  assert.match(sql, /array\['a','b''c'\]/);
  assert.match(sql, /on conflict \(legacy_id\) do nothing/);
});
