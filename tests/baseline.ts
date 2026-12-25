import { levels } from './levels';
import { casual, difficultyBand } from './players';
import { simulate } from './simulation';
import { candidate } from './variants';

const trials = Number(process.argv[2] ?? 10000);
const seed = Number(process.argv[3] ?? 20261225);
const pct = (p: number) => (100 * p).toFixed(1) + '%';
console.log('单一休闲策略，温度 ' + casual.temperature + '，每关 ' + trials + ' 局，种子 ' + seed + '。');
console.log('| 关卡 | 步数 | 最少占碟 | 模型通过率 | 抽样通过局数 | 抽样通过率 | 原版难度 | 候选通过率 | 候选抽样通过率 |');
console.log('|---|---:|---:|---:|---:|---:|---|---:|---:|');
for (const { config, route, minPlates, cells } of levels) {
    const r = simulate(config, trials, seed);
    const variant = candidate(config);
    const alt = variant && simulate(variant, trials, seed);
    const name = config.id + ' ' + config.name + (cells ? '（推演）' : '');
    console.log('| ' + [name, route.length, minPlates, pct(r.rate), r.wins, pct(r.sampled),
        difficultyBand(r.rate), alt ? pct(alt.rate) : '—', alt ? pct(alt.sampled) : '—'].join(' | ') + ' |');
}
