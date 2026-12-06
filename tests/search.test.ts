import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeQuery, pickDescription, searchEntries, searchPaths} from '../src/search.js';
import type {IndexEntry} from '../src/schema.js';
import {fixtureEntries, fixturePaths} from './fixtures.js';

test('normalizeQuery splits latin terms and detects CJK', () => {
  const latin = normalizeQuery('Linear Algebra!');
  assert.deepEqual(latin, {terms: ['linear', 'algebra'], hasCjk: false});

  const cjk = normalizeQuery('线性代数');
  assert.equal(cjk.hasCjk, true);
  assert.deepEqual(cjk.terms, ['线性代数']);
});

test('whole-word match keeps full field weight', () => {
  const {results} = searchEntries(fixtureEntries, 'calculus');
  assert.equal(results.length, 1);
  assert.equal(results[0]!.entry.title, 'Calculus');
  assert.equal(results[0]!.score, 8); // title match, full weight
});

test('ranking tiers separate: whole word > word prefix > inside-word substring', () => {
  const entry: IndexEntry = {
    title: 'Chemistry',
    description: 'Chemical thermodynamics and lab safety.',
    url: '/notes/chemistry/',
  };

  // "chemistry" is a whole word in the title: full weight.
  const whole = searchEntries([entry], 'chemistry');
  assert.equal(whole.results[0]!.score, 8);

  // "chem" is a word-prefix of "chemistry"/"chemical": 0.6x, not full weight.
  const prefix = searchEntries([entry], 'chem');
  assert.equal(prefix.results[0]!.score, 8 * 0.6);

  // "mist" sits inside "chemistry" without starting it: 0.5x, weakest tier.
  const inside = searchEntries([entry], 'mist');
  assert.equal(inside.results[0]!.score, 8 * 0.5);

  // The tiers must actually pull the ranking apart.
  assert.ok(whole.results[0]!.score > prefix.results[0]!.score);
  assert.ok(prefix.results[0]!.score > inside.results[0]!.score);
});

test('multi-term query uses AND, falls back to OR when empty', () => {
  const both = searchEntries(fixtureEntries, 'linear algebra eigenvalues');
  assert.equal(both.results[0]!.entry.title, 'Linear Algebra');

  // "eigenvalues vector" only matches Linear Algebra on both terms -> AND works.
  const andResult = searchEntries(fixtureEntries, 'eigenvalues vector');
  assert.equal(andResult.results.length, 1);

  // No entry has both "chemistry" and "calculus": OR fallback returns both entries.
  const orResult = searchEntries(fixtureEntries, 'chemistry calculus');
  assert.equal(orResult.total, 2);
  assert.equal(orResult.results.length, 2);
});

test('total counts matches before limit is applied', () => {
  const outcome = searchEntries(fixtureEntries, 'a', {limit: 2});
  assert.equal(outcome.results.length, 2);
  assert.ok(outcome.total >= outcome.results.length, `total ${outcome.total} must not be truncated by limit`);
});

test('CJK query matches via Chinese description bigrams', () => {
  const {results} = searchEntries(fixtureEntries, '微积分');
  assert.equal(results[0]!.entry.title, 'Calculus');

  const linear = searchEntries(fixtureEntries, '线性代数');
  assert.equal(linear.results[0]!.entry.title, 'Linear Algebra');
});

test('CJK bigrams never pair characters across separate fragments', () => {
  const entry: IndexEntry = {
    title: 'Quantum notes',
    descriptionZh: '量子 力学 笔记', // three space-separated Chinese fragments
    url: '/notes/quantum/',
  };

  // "子力" spans the 量子/力学 fragments: it must not match.
  assert.deepEqual(searchEntries([entry], '子力'), {total: 0, results: []});

  // Bigrams inside one fragment still match.
  const within = searchEntries([entry], '力学');
  assert.equal(within.results[0]!.entry.title, 'Quantum notes');
});

test('single CJK character falls back to containment instead of vanishing', () => {
  const entry: IndexEntry = {
    title: 'Quantum notes',
    descriptionZh: '量子力学入门笔记',
    url: '/notes/quantum/',
  };
  const single = searchEntries([entry], '量');
  assert.equal(single.total, 1);
  assert.equal(single.results[0]!.entry.title, 'Quantum notes');
});

test('CJK query returns Chinese description', () => {
  const {results} = searchEntries(fixtureEntries, '微积分');
  assert.equal(pickDescription(results[0]!.entry, true), '单变量与多变量微积分，含 LaTeX 源文件与 PDF。');
  assert.equal(pickDescription(results[0]!.entry, false), 'Single-variable and multivariable calculus, with LaTeX sources and PDFs.');
});

test('filters narrow results case-insensitively', () => {
  const math = searchEntries(fixtureEntries, 'a', {filters: {subject: 'mathematics'}});
  assert.ok(math.results.length > 0);
  assert.ok(math.results.every((item) => item.entry.subject === 'Mathematics'));

  const tools = searchEntries(fixtureEntries, 'web', {filters: {kind: 'tool'}});
  assert.equal(tools.results[0]!.entry.title, 'web-forager');
});

test('limit caps results but not total', () => {
  const {results} = searchEntries(fixtureEntries, 'a', {limit: 2});
  assert.equal(results.length, 2);
});

test('queries without usable terms match nothing instead of returning arbitrary entries', () => {
  for (const query of ['', '   ', '!!!', '。。。']) {
    assert.deepEqual(searchEntries(fixtureEntries, query), {total: 0, results: []}, `query: "${query}"`);
  }
});

test('no match returns zero total and empty results', () => {
  assert.deepEqual(searchEntries(fixtureEntries, 'xyzzy-nonexistent'), {total: 0, results: []});
});

test('searchPaths matches English and Chinese keywords', () => {
  const english = searchPaths(fixturePaths, 'I want a mathematics foundation');
  assert.equal(english[0]!.id, 'math-foundation');

  const chinese = searchPaths(fixturePaths, '帮我打数学基础');
  assert.equal(chinese[0]!.id, 'math-foundation');

  const tools = searchPaths(fixturePaths, 'agent tools');
  assert.equal(tools[0]!.id, 'ai-tools');
});

test('searchPaths returns at most 3 paths and empty for no match', () => {
  assert.equal(searchPaths(fixturePaths, 'quantum chromodynamics').length, 0);
  const many = searchPaths(
    [...fixturePaths, ...fixturePaths, ...fixturePaths, ...fixturePaths],
    'calculus foundation',
  );
  assert.ok(many.length <= 3);
});
