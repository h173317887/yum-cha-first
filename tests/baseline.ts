import { levels } from './levels';
import { casual, difficultyBand } from './players';
import { simulate } from './simulation';

const trials = Number(process.argv[2] ?? 10000);
const seed = Number(process.argv[3] ?? 20261225);
const pct = (p: number) => (100 * p).toFixed(1) + '%';
console.log('单一休闲策略，温度 ' + casual.temperature + '，每关 ' + trials + ' 局，种子 ' + seed + '。');
console.log('| 关卡 | 步数 | 最少占碟 | 模型通过率 | 抽样通过局数 | 抽样通过率 | 休闲分档 | 只拆最高 | 先直送再挑最高 |');
console.log('|---|---:|---:|---:|---:|---:|---|---:|---:|');
const qualityRows: string[] = [];
for (const { config, route, minPlates, cells } of levels) {
    const r = simulate(config, trials, seed);
    const name = config.id + ' ' + config.name + (cells ? '（推演）' : '');
    console.log('| ' + [name, route.length, minPlates, pct(r.rate), r.wins, pct(r.sampled),
        difficultyBand(r.rate), pct(r.highest), pct(r.tall)].join(' | ') + ' |');
    const q = r.quality;
    const f = q.failure;
    qualityRows.push('| ' + [name, pct(q.one), pct(q.two), (100 * q.gain).toFixed(1),
        q.decisions.toFixed(2), f ? f.delay.toFixed(2) : '—', f ? pct(f.late) : '—',
        f ? '第 ' + f.step + ' 步 · ' + pct(f.share) : '—'].join(' | ') + ' |');
}
console.log('\n| 关卡 | 一步省碟 | 两步省碟 | 收益（百分点） | 通关局关键选择 | 失败局延迟（步） | 延迟 ≥5 步 | 首次无解最集中处 |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
console.log(qualityRows.join('\n'));
