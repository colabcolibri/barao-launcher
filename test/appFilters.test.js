import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UNTAGGED_KEY,
  normalizeTags,
  getTagStats,
  filterApps,
  groupApps,
  reorderSingleAppIds,
  reorderProjectTopEntries,
  reorderKeysList
} from '../src/utils/appFilters.js';

const SAMPLE_APPS = [
  {
    id: 'nfse',
    name: 'Barão NFS-e',
    group: '',
    tags: ['Barao', 'Fiscal'],
    port: 3333,
    command: 'pnpm start',
    cwd: '~/Code/barao-nfse',
    state: 'running_managed'
  },
  {
    id: 'quitou-web',
    name: 'Quitou Web',
    group: 'Quitou',
    tags: ['Fintech', 'Frontend'],
    port: 3000,
    command: 'pnpm dev',
    cwd: '~/Code/quitou/web',
    state: 'stopped'
  },
  {
    id: 'quitou-api',
    name: 'Quitou API',
    group: 'Quitou',
    tags: ['fintech', 'API'],
    port: 4000,
    command: 'pnpm start:api',
    cwd: '~/Code/quitou/api',
    state: 'running_external'
  },
  {
    id: 'mailpit',
    name: 'Mailpit',
    group: '',
    tags: [],
    port: 8025,
    command: 'mailpit',
    cwd: '~',
    state: 'stopped'
  }
];

test('normalizeTags trims, strips leading #, and deduplicates case-insensitively', () => {
  assert.deepEqual(normalizeTags([' #API ', 'api', '', '##Infra ']), ['API', 'Infra']);
});

test('getTagStats counts unique tags and untagged apps respecting tagOrder', () => {
  const stats = getTagStats(SAMPLE_APPS, ['fintech']);
  assert.equal(stats.untaggedCount, 1);
  assert.equal(stats.tags[0].key, 'fintech');
  assert.equal(stats.tags[0].count, 2);
});

test('filterApps filters by selectedTags, untagged, and #tag search query', () => {
  const fintechOnly = filterApps(SAMPLE_APPS, { selectedTags: ['fintech'] });
  assert.deepEqual(
    fintechOnly.map((a) => a.id),
    ['quitou-web', 'quitou-api']
  );

  const untaggedOnly = filterApps(SAMPLE_APPS, { selectedTags: [UNTAGGED_KEY] });
  assert.deepEqual(
    untaggedOnly.map((a) => a.id),
    ['mailpit']
  );

  const byHashQuery = filterApps(SAMPLE_APPS, { search: '#fiscal' });
  assert.deepEqual(
    byHashQuery.map((a) => a.id),
    ['nfse']
  );
});

test('groupApps supports project, tag, and flat grouping modes', () => {
  const byProject = groupApps(SAMPLE_APPS, { groupBy: 'project' });
  assert.deepEqual(
    byProject.map((e) => e.key),
    ['nfse', 'group:Quitou', 'mailpit']
  );

  const byTag = groupApps(SAMPLE_APPS, { groupBy: 'tag', tagOrder: ['fintech'] });
  assert.equal(byTag[0].tagKey, 'fintech');
  assert.deepEqual(
    byTag[0].apps.map((a) => a.id),
    ['quitou-web', 'quitou-api']
  );
  assert.equal(byTag.at(-1).tagKey, UNTAGGED_KEY);

  const flat = groupApps(SAMPLE_APPS, { groupBy: 'none' });
  assert.equal(flat.length, 4);
  assert.ok(flat.every((e) => e.type === 'single'));
});

test('reorderProjectTopEntries moves whole project groups and standalone apps cleanly', () => {
  const movedGroupFirst = reorderProjectTopEntries(
    SAMPLE_APPS,
    'group:Quitou',
    'nfse',
    'before'
  );
  assert.deepEqual(movedGroupFirst, ['quitou-web', 'quitou-api', 'nfse', 'mailpit']);

  const movedMailpitAfterGroup = reorderProjectTopEntries(
    SAMPLE_APPS,
    'mailpit',
    'nfse',
    'after'
  );
  assert.deepEqual(movedMailpitAfterGroup, ['nfse', 'mailpit', 'quitou-web', 'quitou-api']);
});

test('reorderSingleAppIds and reorderKeysList reorder items inside groups and tag sections', () => {
  const swappedInGroup = reorderSingleAppIds(
    SAMPLE_APPS,
    'quitou-api',
    'quitou-web',
    'before'
  );
  assert.deepEqual(swappedInGroup, ['nfse', 'quitou-api', 'quitou-web', 'mailpit']);

  assert.deepEqual(reorderKeysList(['a', 'b', 'c'], 'c', 'a', 'before'), ['c', 'a', 'b']);
  assert.deepEqual(reorderKeysList(['a', 'b', 'c'], 'a', 'b', 'after'), ['b', 'a', 'c']);
});
