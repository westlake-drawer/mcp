import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeQuery, pickDescription, searchEntries, searchPaths} from '../src/search.js';
import {fixtureEntries, fixturePaths} from './fixtures.js';

test('normalizeQuery splits latin terms and detects CJK', () => {
  const latin = normalizeQuery('Linear Algebra!');
  assert.deepEqual(latin, {terms: ['linear', 'algebra'], hasCjk: false});

  const cjk = normalizeQuery('线性代数');
  assert.equal(cjk.hasCjk, true);
  assert.deepEqual(cjk.terms, ['线性代数']);
});

test('latin substring match, field weighting puts title first', () => {
  const results = searchEntries(fixtureEntries, 'calculus');
  assert.equal(results.length, 1);
  assert.equal(results[0]!.entry.title, 'Calculus');
  assert.equal(results[0]!.score, 8); // title match, full weight
});

test('word-prefix match ranks below exact substring', () => {
  const results = searchEntries(fixtureEntries, 'chem');
  assert.equal(results[0]!.entry.title, 'General Chemistry');
  // "chem" is a word-prefix of "chemistry" (0.4x), not a whole-word match (1x).
  assert.ok(results[0]!.score > 0);
  assert.ok(results[0]!.score < 8);
});

test('multi-term query uses AND, falls back to OR when empty', () => {
  const both = searchEntries(fixtureEntries, 'linear algebra eigenvalues');
  assert.equal(both[0]!.entry.title, 'Linear Algebra');

  // "eigenvalues vector" only matches Linear Algebra on both terms -> AND works.
  const andResult = searchEntries(fixtureEntries, 'eigenvalues vector');
  assert.equal(andResult.length, 1);

  // No entry has both "chemistry" and "calculus": OR fallback returns both entries.
  const orResult = searchEntries(fixtureEntries, 'chemistry calculus');
  assert.equal(orResult.length, 2);
});

test('CJK query matches via Chinese description bigrams', () => {
  const results = searchEntries(fixtureEntries, '微积分');
  assert.equal(results[0]!.entry.title, 'Calculus');

  const linear = searchEntries(fixtureEntries, '线性代数');
  assert.equal(linear[0]!.entry.title, 'Linear Algebra');
});

test('CJK query returns Chinese description', () => {
  const results = searchEntries(fixtureEntries, '微积分');
  assert.equal(pickDescription(results[0]!.entry, true), '单变量与多变量微积分，含 LaTeX 源文件与 PDF。');
  assert.equal(pickDescription(results[0]!.entry, false), 'Single-variable and multivariable calculus, with LaTeX sources and PDFs.');
});

test('filters narrow results case-insensitively', () => {
  const math = searchEntries(fixtureEntries, 'a', {filters: {subject: 'mathematics'}});
  assert.ok(math.length > 0);
  assert.ok(math.every((item) => item.entry.subject === 'Mathematics'));

  const tools = searchEntries(fixtureEntries, 'web', {filters: {kind: 'tool'}});
  assert.equal(tools[0]!.entry.title, 'web-forager');
});

test('limit is applied and capped', () => {
  const results = searchEntries(fixtureEntries, 'a', {limit: 2});
  assert.equal(results.length, 2);
});

test('empty query lists entries without scoring', () => {
  const results = searchEntries(fixtureEntries, '', {limit: 3});
  assert.equal(results.length, 3);
});

test('no match returns empty array', () => {
  assert.deepEqual(searchEntries(fixtureEntries, 'xyzzy-nonexistent'), []);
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
