#!/usr/bin/env node
/**
 * 衣见倾心 公开接口压力测试脚本
 * 使用 autocannon 进行 HTTP 压力测试
 *
 * 注意：服务端有 IP 限流（200ms 窗口内 100 次请求，超过封禁 1200s）
 * 因此测试分阶段进行，每个端点独立测试，避免触发全局封禁。
 *
 * 用法：node test/stress-test.js [baseUrl]
 * 默认 baseUrl: http://localhost:3000
 */

const autocannon = require('autocannon');

const BASE = 'https://fabrix.api.jift.top';

/** 测试端点列表 */
const ENDPOINTS = [
  { name: '社区 Feed', path: '/api/v1/feed/items?page=1&pageSize=10', method: 'GET' },
  { name: '天气', path: '/api/v1/feed/weather', method: 'GET' },
  { name: '日程', path: '/api/v1/feed/schedule', method: 'GET' },
  { name: '系统设置', path: '/api/v1/settings/public', method: 'GET' },
];

/**
 * 格式化字节数
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
}

/**
 * 格式化延迟
 */
function formatLatency(ms) {
  if (ms < 1) return `${(ms * 1000).toFixed(0)}µs`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${ms.toFixed(1)}ms`;
}

/**
 * 运行单个端点的压力测试
 */
function runTest(endpoint) {
  return new Promise((resolve, reject) => {
    const instance = autocannon({
      url: `${BASE}${endpoint.path}`,
      method: endpoint.method,
      connections: 100,
      duration: 30,
      pipelining: 1,
      timeout: 30,
    }, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
  });
}

/**
 * 打印测试结果
 */
function printResult(name, result) {
  const { requests, latency, throughput, errors, timeouts, non2xx } = result;

  console.log(`\n${'─'.repeat(60)}`);
  console.log(`📌 ${name}`);
  console.log(`${'─'.repeat(60)}`);
  console.log(`  请求总数:     ${requests.total.toLocaleString()}`);
  console.log(`  QPS (avg):    ${requests.average.toFixed(1)} req/s`);
  console.log(`  QPS (max):    ${requests.max.toFixed(1)} req/s`);
  console.log(`  延迟 (avg):   ${formatLatency(latency.average)}`);
  console.log(`  延迟 (p50):   ${formatLatency(latency.p50)}`);
  console.log(`  延迟 (p99):   ${formatLatency(latency.p99)}`);
  console.log(`  延迟 (max):   ${formatLatency(latency.max)}`);
  console.log(`  吞吐量 (avg): ${formatBytes(throughput.average)}/s`);
  console.log(`  错误:         ${errors || 0}`);
  console.log(`  超时:         ${timeouts || 0}`);
  console.log(`  非2xx响应:    ${non2xx || 0}`);

  return {
    name,
    total: requests.total,
    qps: requests.average,
    latencyAvg: latency.average,
    latencyP50: latency.p50,
    latencyP99: latency.p99,
    latencyMax: latency.max,
    errors: (errors || 0) + (timeouts || 0),
    non2xx: non2xx || 0,
  };
}

/**
 * 打印汇总表格
 */
function printSummary(results) {
  console.log(`\n\n${'═'.repeat(80)}`);
  console.log('📊 压力测试汇总报告');
  console.log(`${'═'.repeat(80)}`);
  console.log(
    '端点'.padEnd(20) +
    'QPS'.padStart(10) +
    '总请求'.padStart(10) +
    'Avg延迟'.padStart(10) +
    'P99延迟'.padStart(10) +
    '错误'.padStart(8) +
    '非2xx'.padStart(8)
  );
  console.log('─'.repeat(76));

  for (const r of results) {
    console.log(
      r.name.padEnd(20) +
      r.qps.toFixed(1).padStart(10) +
      r.total.toLocaleString().padStart(10) +
      formatLatency(r.latencyAvg).padStart(10) +
      formatLatency(r.latencyP99).padStart(10) +
      String(r.errors).padStart(8) +
      String(r.non2xx).padStart(8)
    );
  }

  console.log('─'.repeat(76));

  const totalReqs = results.reduce((s, r) => s + r.total, 0);
  const avgQps = results.reduce((s, r) => s + r.qps, 0) / results.length;
  const avgLatency = results.reduce((s, r) => s + r.latencyAvg, 0) / results.length;
  const totalErrors = results.reduce((s, r) => s + r.errors, 0);
  const totalNon2xx = results.reduce((s, r) => s + r.non2xx, 0);

  console.log(
    '合计/平均'.padEnd(20) +
    avgQps.toFixed(1).padStart(10) +
    totalReqs.toLocaleString().padStart(10) +
    formatLatency(avgLatency).padStart(10) +
    '—'.padStart(10) +
    String(totalErrors).padStart(8) +
    String(totalNon2xx).padStart(8)
  );
  console.log(`${'═'.repeat(80)}\n`);

  // 性能评级
  console.log('📋 性能评级:');
  for (const r of results) {
    let grade = '🟢 优秀';
    if (r.latencyP99 > 500) grade = '🟡 一般';
    if (r.latencyP99 > 1000) grade = '🔴 需优化';
    if (r.errors > 0 || r.non2xx > 0) grade = '⚠️  有错误';
    console.log(`  ${r.name}: ${grade} (P99=${formatLatency(r.latencyP99)}, QPS=${r.qps.toFixed(0)})`);
  }
  console.log('');
}

async function main() {
  console.log('🚀 衣见倾心 公开接口压力测试');
  console.log(`   目标: ${BASE}`);
  console.log(`   端点: ${ENDPOINTS.length} 个`);
  console.log(`   并发: 10 连接 × 10 秒/端点`);
  console.log(`   预计耗时: ~${ENDPOINTS.length * 12}s (含间隔)\n`);

  // 先确认服务可达
  try {
    const resp = await fetch(`${BASE}/api/v1/feed/items`);
    if (!resp.ok) {
      console.error(`❌ 服务不可达: HTTP ${resp.status}`);
      process.exit(1);
    }
    console.log('✅ 服务连接正常\n');
  } catch (e) {
    console.error(`❌ 无法连接到 ${BASE}: ${e.message}`);
    process.exit(1);
  }

  const results = [];

  for (let i = 0; i < ENDPOINTS.length; i++) {
    const ep = ENDPOINTS[i];
    console.log(`[${i + 1}/${ENDPOINTS.length}] 正在测试: ${ep.name} (${ep.method} ${ep.path})`);

    try {
      const result = await runTest(ep);
      const summary = printResult(ep.name, result);
      results.push(summary);
    } catch (err) {
      console.error(`  ❌ 测试失败: ${err.message}`);
      results.push({
        name: ep.name,
        total: 0,
        qps: 0,
        latencyAvg: 0,
        latencyP50: 0,
        latencyP99: 0,
        latencyMax: 0,
        errors: 1,
        non2xx: 0,
      });
    }

    // 端点间暂停 2 秒，避免触发 IP 限流
    if (i < ENDPOINTS.length - 1) {
      console.log('  ⏳ 等待 2s 避免限流...');
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  printSummary(results);
}

main().catch(err => {
  console.error('压力测试异常退出:', err);
  process.exit(1);
});
