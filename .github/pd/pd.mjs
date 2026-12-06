// Prisoner's dilemma played through issues. The README plays Tit-for-Tat against the crowd:
// it copies the previous visitor's move, so each player decides how the next one is treated.
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const PAYOFF = { cooperate: { cooperate: [3, 3], defect: [0, 5] }, defect: { cooperate: [5, 0], defect: [1, 1] } };
const ICON = { cooperate: '🤝 Cooperate', defect: '🗡️ Defect' };
const REPO = 'suvodeep12/suvodeep12';
const START = '<!-- PD:START -->';
const END = '<!-- PD:END -->';

export const initialState = () => ({ round: 0, lastMove: 'cooperate', lastPlayer: null, crowd: 0, readme: 0, cooperations: 0, defections: 0, history: [] });

export function parseMove(title) {
	const m = /^pd\|(cooperate|defect)$/.exec(String(title).trim().toLowerCase());
	return m ? m[1] : null;
}

export function play(state, move, player, at = new Date().toISOString()) {
	if (state.lastPlayer && state.lastPlayer.toLowerCase() === player.toLowerCase()) {
		return { error: `You played the last round, @${player}. Let someone else move first, then come back.` };
	}
	const readmeMove = state.lastMove;
	const [you, readme] = PAYOFF[move][readmeMove];
	const round = state.round + 1;
	const next = {
		...state,
		round,
		lastMove: move,
		lastPlayer: player,
		crowd: state.crowd + you,
		readme: state.readme + readme,
		cooperations: state.cooperations + (move === 'cooperate' ? 1 : 0),
		defections: state.defections + (move === 'defect' ? 1 : 0),
		history: [{ round, player, move, readmeMove, you, readme, at }, ...state.history].slice(0, 8),
	};
	return { state: next, round, readmeMove, you, readme };
}

const link = (move) =>
	`https://github.com/${REPO}/issues/new?title=pd%7C${move}&body=Press+%22Create%22+to+play.+The+scoreboard+updates+within+a+minute.`;

export function renderBoard(s) {
	const rate = s.round ? Math.round((100 * s.cooperations) / s.round) : 100;
	const rows = s.history
		.map((h) => `| ${h.round} | [@${h.player}](https://github.com/${h.player}) | ${ICON[h.move]} | ${ICON[h.readmeMove]} | ${h.you} – ${h.readme} |`)
		.join('\n');
	return [
		START,
		`**The next visitor faces: ${ICON[s.lastMove]}**`,
		'',
		`<a href="${link('cooperate')}"><img alt="Cooperate" src="https://img.shields.io/badge/%F0%9F%A4%9D-Cooperate-2ea44f?style=for-the-badge"></a> <a href="${link('defect')}"><img alt="Defect" src="https://img.shields.io/badge/%F0%9F%97%A1%EF%B8%8F-Defect-cf222e?style=for-the-badge"></a>`,
		'',
		`| Rounds | Crowd score | README score | Cooperation rate |`,
		`|---|---|---|---|`,
		`| ${s.round} | ${s.crowd} | ${s.readme} | ${rate}% |`,
		...(rows ? ['', '<details><summary>Recent rounds</summary>', '', '| # | Player | Played | README played | Points (you – README) |', '|---|---|---|---|---|', rows, '', '</details>'] : []),
		END,
	].join('\n');
}

export function replaceBoard(readme, board) {
	const a = readme.indexOf(START);
	const b = readme.indexOf(END);
	if (a < 0 || b < a) throw new Error('README is missing the PD markers');
	return readme.slice(0, a) + board + readme.slice(b + END.length);
}

function main() {
	const { TITLE = '', PLAYER = '', STATE_PATH = 'pd/state.json', README_PATH = 'README.md', COMMENT_PATH, GITHUB_OUTPUT } = process.env;
	const out = (k, v) => GITHUB_OUTPUT && appendFileSync(GITHUB_OUTPUT, `${k}=${v}\n`);
	const move = parseMove(TITLE);
	let comment;
	if (!move || !PLAYER) {
		comment = 'I could not read a move. Use one of the buttons on the profile README.';
		out('changed', 'false');
	} else {
		const state = JSON.parse(readFileSync(STATE_PATH, 'utf8'));
		const r = play(state, move, PLAYER);
		if (r.error) {
			comment = r.error;
			out('changed', 'false');
		} else {
			writeFileSync(STATE_PATH, JSON.stringify(r.state, null, 2) + '\n');
			writeFileSync(README_PATH, replaceBoard(readFileSync(README_PATH, 'utf8'), renderBoard(r.state)));
			const prev = state.lastPlayer ? `copying @${state.lastPlayer}` : 'its opening move';
			comment = [
				`**Round ${r.round}.** You played ${ICON[move]}. The README played ${ICON[r.readmeMove]} (${prev}).`,
				`You scored **${r.you}**, the README scored **${r.readme}**.`,
				'',
				`The next visitor will face ${ICON[move]}. See the scoreboard: https://github.com/suvodeep12`,
			].join('\n');
			out('changed', 'true');
			out('round', String(r.round));
		}
	}
	if (COMMENT_PATH) writeFileSync(COMMENT_PATH, comment + '\n');
	else console.log(comment);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
