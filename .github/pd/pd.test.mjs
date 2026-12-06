import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, parseMove, play, renderBoard, replaceBoard } from './pd.mjs';

test('parses only exact moves', () => {
	assert.equal(parseMove(' PD|Cooperate '), 'cooperate');
	assert.equal(parseMove('pd|defect'), 'defect');
	assert.equal(parseMove('pd|defect; rm -rf /'), null);
	assert.equal(parseMove('hello'), null);
});

test('README plays tit-for-tat against the previous visitor', () => {
	let s = initialState();
	let r = play(s, 'defect', 'a'); // README opens with cooperate
	assert.deepEqual([r.readmeMove, r.you, r.readme], ['cooperate', 5, 0]);
	r = play(r.state, 'cooperate', 'b'); // README copies a's defect
	assert.deepEqual([r.readmeMove, r.you, r.readme], ['defect', 0, 5]);
	r = play(r.state, 'cooperate', 'c');
	assert.deepEqual([r.readmeMove, r.you, r.readme], ['cooperate', 3, 3]);
	assert.equal(r.state.round, 3);
	assert.equal(r.state.crowd, 8);
	assert.equal(r.state.readme, 8);
	assert.equal(r.state.cooperations, 2);
});

test('same player cannot move twice in a row', () => {
	const r = play(initialState(), 'cooperate', 'Alice');
	assert.ok(play(r.state, 'defect', 'alice').error);
});

test('history keeps the 8 most recent rounds', () => {
	let s = initialState();
	for (let i = 0; i < 10; i++) s = play(s, 'cooperate', `p${i}`).state;
	assert.equal(s.history.length, 8);
	assert.equal(s.history[0].player, 'p9');
});

test('board replaces only the marked block', () => {
	const md = 'top\n<!-- PD:START -->\nold\n<!-- PD:END -->\nbottom';
	const out = replaceBoard(md, renderBoard(initialState()));
	assert.ok(out.startsWith('top\n<!-- PD:START -->'));
	assert.ok(out.endsWith('<!-- PD:END -->\nbottom'));
	assert.ok(!out.includes('old'));
	assert.throws(() => replaceBoard('no markers', 'x'));
});
