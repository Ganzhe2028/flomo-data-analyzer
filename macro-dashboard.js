/**
 * Flomo Macro Dashboard Renderer
 * Renders analysis results for macro time ranges (quarter, half-year, year).
 */
const FlomoMacroDashboard = (() => {
  /**
   * Render all macro modules.
   */
  function render(results) {
    renderCore(results.core, results.label, results.prevLabel);
    renderTopics(results.topics, results.label, results.prevLabel);
    renderGrowth(results.growth, results.prevLabel);
    renderKeywords(results.keywords, results.prevLabel);
    renderAction(results.action);
    renderTime(results.time);
    renderContinuity(results.continuity);
    renderMonthlyTrend(results.time.monthlyTrend, results.monthsCovered);
  }

  // ============================
  // Module 1: Core Metrics
  // ============================
  function renderCore(data, label, prevLabel) {
    const el = document.getElementById("macroCore");
    el.innerHTML = [
      metricCardCompare(
        "总 MEMO 数",
        data.totalMemos,
        "条",
        data.prevTotalMemos,
        data.memoChange,
      ),
      metricCardCompare(
        "总字数",
        data.totalChars.toLocaleString(),
        "字",
        data.prevTotalChars.toLocaleString(),
        data.charChange,
      ),
      metricCard("音频数量", data.audioCount, "条"),
      metricCard("图片/视频", data.imageVideoCount, "个"),
      metricCardCompare(
        "活跃天数",
        data.activeDays,
        `/ ${data.totalDaysInRange} 天`,
        data.prevActiveDays,
        data.dayChange,
      ),
      metricCard("日均记录", data.avgPerDay, "次/天"),
    ].join("");
  }

  // ============================
  // Module 2: Topics
  // ============================
  function renderTopics(topics, label, prevLabel) {
    const tbody = document.querySelector("#macroTopicTable tbody");
    const thPrev = document.getElementById("macroTopicPrevHeader");
    if (thPrev) thPrev.textContent = `上期权重`;

    if (topics.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:var(--sp-6)">暂无标签数据</td></tr>';
      return;
    }
    tbody.innerHTML = topics
      .map(
        (t) => `
            <tr>
                <td><span class="tag-name">${esc(t.tag)}</span></td>
                <td>${t.currentWeight.toFixed(1)}%</td>
                <td>${t.prevWeight.toFixed(1)}%</td>
                <td>${changeBadge(t.change)}</td>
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
  function renderGrowth(data, prevLabel) {
    const el = document.getElementById("macroGrowth");
    el.innerHTML = [
      metricCardCompare(
        "成长信号",
        data.currentCount,
        "条",
        data.prevCount,
        data.growthChange,
      ),
      metricCard("成长密度", data.density, "次/周"),
      metricCard("解决问题", data.solvedCount, "个"),
    ].join("");
  }

  // ============================
  // Module 4: Keywords
  // ============================
  function renderKeywords(keywords, prevLabel) {
    const tbody = document.querySelector("#macroKeywordTable tbody");
    if (keywords.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:var(--sp-6)">暂无关键词数据</td></tr>';
      return;
    }
    tbody.innerHTML = keywords
      .map(
        (k) => `
            <tr>
                <td style="color:var(--text-muted)">${k.rank}</td>
                <td style="font-weight:500">${esc(k.word)}</td>
                <td>${k.freq}</td>
                <td>${k.prevFreq || "—"}</td>
                <td>${k.prevFreq > 0 ? changeBadge(k.change) : '<span class="change-badge" style="color:var(--green)">新</span>'}</td>
            </tr>
        `,
      )
      .join("");
  }

  // ============================
  // Module 5: Action vs Thinking
  // ============================
  function renderAction(data) {
    const el = document.getElementById("macroAction");
    el.innerHTML = [
      metricCard("行动类 MEMO", `${data.actionPct}`, "%"),
      metricCard("反思类 MEMO", `${data.thinkPct}`, "%"),
      metricCard("行动/思考比", data.ratio, ""),
    ].join("");

    const barWrap = document.getElementById("macroActionBar");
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
  // Module 6: Time Structure
  // ============================
  function renderTime(data) {
    const periodEl = document.getElementById("macroTimePeriod");
    const weekdayEl = document.getElementById("macroWeekday");
    const topDaysEl = document.getElementById("macroTopDays");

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

  // ============================
  // Module 7: Continuity
  // ============================
  function renderContinuity(data) {
    const el = document.getElementById("macroContinuity");
    el.innerHTML = [
      metricCard("最长连续", data.maxStreak, "天"),
      metricCard("断档天数", data.gapDays, `/ ${data.totalDaysInRange} 天`),
      metricCard("复现主题", data.recurringCount, "个 (≥5天)"),
    ].join("");
  }

  // ============================
  // Monthly Trend Chart
  // ============================
  function renderMonthlyTrend(monthlyTrend, monthsCovered) {
    const el = document.getElementById("macroMonthlyTrend");
    if (!el) return;

    // Build ordered data for all covered months
    const data = {};
    monthsCovered.forEach((m) => {
      data[m] = monthlyTrend[m] || 0;
    });

    el.innerHTML = renderBarChart(data);
  }

  // ============================
  // Shared helpers
  // ============================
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

  function metricCard(label, value, unit) {
    return `
      <div class="metric-card">
        <div class="metric-label">${label}</div>
        <div class="metric-value">${value}<span class="unit">${unit || ""}</span></div>
      </div>
    `;
  }

  function metricCardCompare(label, value, unit, prevValue, changeVal) {
    const n = parseFloat(changeVal);
    const cls = n > 0 ? "up" : n < 0 ? "down" : "neutral";
    const arrow = n > 0 ? "↑" : n < 0 ? "↓" : "—";
    const changeText = cls === "up" ? "增长" : cls === "down" ? "下降" : "持平";
    const absVal = Math.abs(n) === Infinity ? "∞" : Math.abs(n).toFixed(0);
    return `
      <div class="metric-card">
        <div class="metric-label">${label}</div>
        <div class="metric-value">${value}<span class="unit">${unit || ""}</span></div>
        <div class="metric-sub" style="margin-top:var(--sp-1);font-size:0.78rem;color:var(--text-muted)">上期: ${prevValue}</div>
        <div class="metric-change ${cls}">${arrow} ${absVal}% ${changeText}</div>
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
