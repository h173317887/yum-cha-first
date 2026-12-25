import { levels } from './levels';
import { mix, players } from './players';
import { comparePlayers } from './simulation';

const trials = Number(process.argv[2] ?? 10000);
const seed = Number(process.argv[3] ?? 20261225);
const percent = (p: number) => (100 * p).toFixed(1) + '%';
const names = players.map(p => p.name);
const columns = ['关卡', ...names, '综合', '抽样综合', '只拆最高', '直送再挑高摞', '避免重复暂存'];
console.log('仅供对照。每关每种策略 ' + trials + ' 局，种子 ' + seed + '，比例 ' + players.map(p => p.share).join('/') + '。');
console.log('| ' + columns.join(' | ') + ' |');
console.log('|---|' + '---:|'.repeat(columns.length - 1));
const counts: string[] = [];
const scenarios: string[] = [];
const beginners = [20, 50, 20, 8, 2];
const planners = [5, 15, 30, 35, 15];
for (const { config, cells } of levels) {
    const r = comparePlayers(config, trials, seed);
    const name = config.id + ' ' + config.name + (cells ? '（推演）' : '');
    const row = [...r.rates, r.mixed, r.sampled, r.highest, r.tall, r.distinct];
    console.log('| ' + [name, ...row.map(percent)].join(' | ') + ' |');
    const mixes = [mix(r.rates, beginners), r.mixed, mix(r.rates, planners)];
    scenarios.push('| ' + [config.id, ...mixes.map(percent)].join(' | ') + ' |');
    counts.push('| ' + [config.id, ...r.wins].join(' | ') + ' |');
}
console.log('\n各策略抽样通关局数\n');
console.log('| 关卡 | ' + names.join(' | ') + ' |');
console.log('|---|' + '---:|'.repeat(names.length));
console.log(counts.join('\n'));

console.log('\n更换人群占比，单个策略保持不变。\n');
console.log('| 关卡 | 新手较多 ' + beginners.join('/') + ' | 默认 | 规划较多 ' + planners.join('/') + ' |');
console.log('|---|---:|---:|---:|');
console.log(scenarios.join('\n'));
