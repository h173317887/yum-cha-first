import { levels } from './levels';
import { analyze } from './analysis';

const percent = (p: number) => (100 * p).toFixed(1) + '%';
console.log('| 关卡 | 参考步数 | 可解首步/合法首步 | 随机 | 直送优先 | 看两步 | 两步后无解的开局 |');
console.log('|---|---:|---:|---:|---:|---:|---|');
for (const { config, route, cells, keys } of levels) {
    const { firstMoves, lostPairs, random, direct, lookahead } = analyze(config);
    const viable = firstMoves.filter(p => p > 0).length;
    const name = config.id + ' ' + config.name + (cells ? '（推演）' : '');
    console.log('| ' + [name, route.length, viable + '/' + firstMoves.length,
        ...[random, direct, lookahead].map(percent), lostPairs.map(([a, b]) => keys[a] + keys[b]).join('、') || '—'].join(' | ') + ' |');
}
