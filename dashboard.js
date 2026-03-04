/**
 * Flomo Dashboard Renderer
 * Converts analysis results into visual dashboard components.
 */
const FlomoDashboard = (() => {
  /**
   * Render all 10 modules.
   */
  function render(results) {
    renderCore(results.core);
    renderTopics(results.topics);
    renderGrowth(results.growth);
    renderKeywords(results.keywords);
    renderTodos(results.todos);
    renderAttention(results.attention);
    renderAction(results.action);
    renderTime(results.time);
    renderContinuity(results.continuity);
    renderAnomaly(results.anomaly);
  }

  // ============================
  // Module 1: Core Metrics
  // ============================
  function renderCore(data) {
    const el = document.getElementById("coreMetrics");
    el.innerHTML = [
      metricCard("总 MEMO 数", data.totalMemos, "条"),
      metricCard("总字数", data.totalChars.toLocaleString(), "字"),
      metricCard("音频数量", data.audioCount, "条"),
      metricCard("图片/视频", data.imageVideoCount, "个"),
      metricCard("活跃天数", data.activeDays, `/ ${data.daysInMonth} 天`),
      metricCard("日均记录", data.avgPerDay, "次/天"),
    ].join("");
  }

  // ============================
  // Module 2: Topics
  // ============================
  function renderTopics(topics) {
    const tbody = document.querySelector("#topicTable tbody");
    if (topics.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:var(--sp-6)">暂无标签数据</td></tr>';
      return;
    }
    tbody.innerHTML = topics
      .map(
        (t) => `
            <tr>
                <td><span class="tag-name">${esc(t.tag)}</span></td>
                <td>${t.currentWeight.toFixed(1)}%</td>
                <td>${t.prevWeight.toFixed(1)}%</td>
                <td>${t.lastYearWeight !== null ? t.lastYearWeight.toFixed(1) + "%" : "—"}</td>
                <td>${changeBadge(t.momChange)}</td>
                <td>${t.yoyChange !== null ? changeBadge(t.yoyChange) : "—"}</td>
                <td>${t.count}</td>
                <td>${t.firstSeen}</td>
                <td>${t.lastSeen}</td>
            </tr>
        `,
      )
      .join("");
  }

  // ============================
  // Module 3: Growth
  // ============================
  function renderGrowth(data) {
    const el = document.getElementById("growthMetrics");
    el.innerHTML = [
      metricCard("本月成长信号", data.currentCount, "条"),
      metricCard("上月成长信号", data.prevCount, "条"),
      metricCard("成长密度", data.density, "次/周"),
      metricCard("解决问题", data.solvedCount, "个"),
      metricCardWithChange("密度变化率", data.densityChange, "%"),
    ].join("");

    // Render growth MEMO excerpts
    const excEl = document.getElementById("growthExcerpts");
    if (!excEl) return;
    if (!data.excerpts || data.excerpts.length === 0) {
      excEl.innerHTML = "";
      return;
    }
    excEl.innerHTML = `
      <div class="growth-excerpts-header">🌱 触发成长信号的 MEMO</div>
      ${data.excerpts
        .map(
          (e) => `
        <div class="growth-excerpt-item">
          <span class="growth-excerpt-date">${esc(e.date)}</span>
          <span class="growth-excerpt-text">${esc(e.snippet)}</span>
          <span class="growth-excerpt-kw">${esc(e.keyword)}</span>
        </div>
      `,
        )
        .join("")}
    `;
  }

  // ============================
  // Module 4: Keywords
  // ============================
  function renderKeywords(keywords) {
    const tbody = document.querySelector("#keywordTable tbody");
    if (keywords.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:var(--sp-6)">暂无关键词数据</td></tr>';
      return;
    }
    tbody.innerHTML = keywords
      .map(
        (k) => `
            <tr class="${k.isWhitelist ? "whitelist-row" : ""}">
                <td style="color:var(--text-muted)">${k.rank}</td>
                <td style="font-weight:500">${k.isWhitelist ? '<span class="whitelist-star">⭐</span>' : ""}${esc(k.word)}</td>
                <td>${k.freq}</td>
                <td>${k.prevFreq || "—"}</td>
                <td>${k.prevFreq > 0 ? changeBadge(k.change) : '<span class="change-badge" style="color:var(--green)">新</span>'}</td>
            </tr>
        `,
      )
      .join("");
  }

  // ============================
  // Module 5: Todos
  // ============================
  function renderTodos(data) {
    const el = document.getElementById("todoMetrics");
    el.innerHTML = [
      metricCard("新增任务", data.totalNew, "个"),
      metricCard("完成任务", data.totalCompleted, "个"),
      metricCard("完成率", data.completionRate, "%"),
    ].join("");
  }

  // ============================
  // Module 6: Attention
  // ============================
  function renderAttention(data) {
    const el = document.getElementById("attentionMetrics");
    let top3Html = "";
    if (data.top3.length > 0) {
      top3Html = `<div class="metric-sub">Top3: ${data.top3.map((t) => "#" + t).join(", ")}</div>`;
    }
    el.innerHTML = [
      `<div class="metric-card">
                <div class="metric-label">主题集中度 (Top3)</div>
                <div class="metric-value">${data.concentration}<span class="unit">%</span></div>
                ${top3Html}
            </div>`,
      metricCard("标签离散度 (Shannon)", data.entropy, "bits"),
      metricCard("新主题数量", data.newTopicCount, "个"),
    ].join("");

    if (data.newTopics.length > 0) {
      el.innerHTML += `
                <div class="metric-card" style="grid-column: 1 / -1">
                    <div class="metric-label">新出现的主题</div>
                    <div class="metric-sub" style="margin-top:var(--sp-2)">
                        ${data.newTopics.map((t) => `<span class="tag-name" style="margin-right:var(--sp-3);display:inline-block;margin-bottom:var(--sp-1)">${esc(t)}</span>`).join("")}
                    </div>
                </div>
            `;
    }
  }

  // ============================
  // Module 7: Action vs Thinking
  // ============================
  function renderAction(data) {
    const el = document.getElementById("actionMetrics");
    el.innerHTML = [
      metricCard("行动类 MEMO", `${data.actionPct}`, "%"),
      metricCard("反思类 MEMO", `${data.thinkPct}`, "%"),
      metricCard("行动/思考比", data.ratio, ""),
    ].join("");

    // Ratio bar
    const barWrap = document.getElementById("actionBar");
    const aW = parseFloat(data.actionPct) || 0;
    const tW = parseFloat(data.thinkPct) || 0;
    const total = aW + tW || 1;
    const aPct = ((aW / total) * 100).toFixed(0);
    const tPct = ((tW / total) * 100).toFixed(0);

    barWrap.innerHTML = `
            <div class="ratio-bar">
                <div class="ratio-seg action" style="width:${aPct}%">${aPct}%</div>
                <div class="ratio-seg thinking" style="width:${tPct}%">${tPct}%</div>
            </div>
            <div class="ratio-label-row">
                <span class="ratio-label"><span class="ratio-dot action"></span>行动类</span>
                <span class="ratio-label"><span class="ratio-dot thinking"></span>反思类</span>
            </div>
        `;
  }

  // ============================
  // Module 8: Time
  // ============================
  function renderTime(data) {
    const periodEl = document.getElementById("timePeriodChart");
    const weekdayEl = document.getElementById("weekdayChart");
    const topDaysEl = document.getElementById("topDays");

    periodEl.innerHTML = renderBarChart(data.periods);
    weekdayEl.innerHTML = renderBarChart(data.weekdays);

    topDaysEl.innerHTML =
      data.topDays
        .map(
          (d, i) => `
            <div class="top-day">
                <span class="top-day-rank">#${i + 1}</span>
                <span class="top-day-date">${d.date}</span>
                <span class="top-day-count">${d.count} 条</span>
            </div>
        `,
        )
        .join("") || '<div class="no-anomaly">暂无数据</div>';
  }

  function renderBarChart(data) {
    const max = Math.max(...Object.values(data), 1);
    return Object.entries(data)
      .map(([label, count]) => {
        const pct = ((count / max) * 100).toFixed(0);
        return `
                <div class="bar-row">
                    <span class="bar-label">${label}</span>
                    <div class="bar-track">
                        <div class="bar-fill" style="width:${pct}%" data-value="${count}"></div>
                    </div>
                    <span class="bar-count">${count}</span>
                </div>
            `;
      })
      .join("");
  }

  // ============================
  // Module 9: Continuity
  // ============================
  function renderContinuity(data) {
    const el = document.getElementById("continuityMetrics");
    el.innerHTML = [
      metricCard("最长连续", data.maxStreak, "天"),
      metricCard("断档天数", data.gapDays, "天"),
      metricCard("复现主题", data.recurringCount, "个"),
    ].join("");
  }

  // ============================
  // Module 10: Anomaly
  // ============================
  function renderAnomaly(anomalyData) {
    const el = document.getElementById("anomalyContent");

    // Handle new { surges, disappeared } format
    const surges = anomalyData.surges || [];
    const disappeared = anomalyData.disappeared || [];

    if (surges.length === 0 && disappeared.length === 0) {
      el.innerHTML = '<div class="no-anomaly">✅ 本月无异常主题变动</div>';
      return;
    }

    let html = "";

    // Surge anomalies (amber)
    html += surges
      .map(
        (a) => `
            <div class="anomaly-card anomaly-surge">
                <div class="anomaly-badge">⚠️ 主题异常增长</div>
                <div style="font-weight:600;font-size:1rem;margin-bottom:var(--sp-2)">
                    <span class="tag-name">${esc(a.tag)}</span>
                </div>
                <div class="anomaly-details">
                    <div class="anomaly-detail">
                        <div class="label">本月权重</div>
                        <div class="value">${a.currentWeight}%</div>
                    </div>
                    <div class="anomaly-detail">
                        <div class="label">上月权重</div>
                        <div class="value">${a.prevWeight}%</div>
                    </div>
                    <div class="anomaly-detail">
                        <div class="label">增长率</div>
                        <div class="value" style="color:var(--amber)">${a.growthRate}%</div>
                    </div>
                    <div class="anomaly-detail">
                        <div class="label">出现次数</div>
                        <div class="value">${a.count}</div>
                    </div>
                </div>
            </div>
        `,
      )
      .join("");

    // Disappeared anomalies (purple)
    html += disappeared
      .map(
        (a) => `
            <div class="anomaly-card anomaly-disappeared">
                <div class="anomaly-badge anomaly-badge--disappeared">📉 主题消失</div>
                <div style="font-weight:600;font-size:1rem;margin-bottom:var(--sp-2)">
                    <span class="tag-name">${esc(a.tag)}</span>
                </div>
                <div class="anomaly-details">
                    <div class="anomaly-detail">
                        <div class="label">上月权重</div>
                        <div class="value">${a.prevWeight}%</div>
                    </div>
                    <div class="anomaly-detail">
                        <div class="label">上月出现</div>
                        <div class="value">${a.prevCount} 次</div>
                    </div>
                    <div class="anomaly-detail">
                        <div class="label">最后出现</div>
                        <div class="value">${a.lastSeen}</div>
                    </div>
                    <div class="anomaly-detail">
                        <div class="label">本月出现</div>
                        <div class="value" style="color:var(--purple)">0 次</div>
                    </div>
                </div>
            </div>
        `,
      )
      .join("");

    el.innerHTML = html;
  }

  // ============================
  // Component Helpers
  // ============================
  function metricCard(label, value, unit) {
    return `
            <div class="metric-card">
                <div class="metric-label">${label}</div>
                <div class="metric-value">${value}<span class="unit">${unit || ""}</span></div>
            </div>
        `;
  }

  function metricCardWithChange(label, changeVal, unit) {
    const n = parseFloat(changeVal);
    const cls = n > 0 ? "up" : n < 0 ? "down" : "neutral";
    const arrow = n > 0 ? "↑" : n < 0 ? "↓" : "—";
    return `
            <div class="metric-card">
                <div class="metric-label">${label}</div>
                <div class="metric-value">${Math.abs(n) === Infinity ? "∞" : Math.abs(n).toFixed(0)}<span class="unit">${unit}</span></div>
                <div class="metric-change ${cls}">${arrow} ${cls === "up" ? "增长" : cls === "down" ? "下降" : "持平"}</div>
            </div>
        `;
  }

  function changeBadge(val) {
    if (val === Infinity || val === -Infinity) {
      return '<span class="change-badge positive">新</span>';
    }
    const n = parseFloat(val);
    if (isNaN(n) || n === 0) return '<span class="change-badge zero">—</span>';
    const cls = n > 0 ? "positive" : "negative";
    const arrow = n > 0 ? "↑" : "↓";
    return `<span class="change-badge ${cls}">${arrow}${Math.abs(n).toFixed(0)}%</span>`;
  }

  function esc(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  return { render };
})();
