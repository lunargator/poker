import * as d3 from "d3";
import { algorithmColors } from "./convergence";

export interface EloRecord {
    algo: string;
    elo: number;
}

const baseline = 1500;
const shown = d3.format(".0f");
const full = d3.format(".8f");

export function drawEloRanking(container: HTMLElement, rows: EloRecord[]) {
    const rated = rows.filter(row => row.algo && Number.isFinite(row.elo));
    const root = d3.select(container);
    root.selectAll("*").remove();

    if(!rated.length) {
        root.append("p").attr("class", "elo-empty").text("No ratings in this file.");
        return;
    }

    const ranked = [...rated].sort((a, b) => b.elo - a.elo || (a.algo < b.algo ? -1 : 1));
    const colors = algorithmColors(ranked.map(row => row.algo));
    const values = ranked.map(row => row.elo);
    const lowest = Math.min(baseline, d3.min(values) ?? baseline);
    const highest = Math.max(baseline, d3.max(values) ?? baseline);
    const span = highest - lowest || 1;
    const domain: [number, number] = [lowest - span * 0.06, highest + span * 0.08];

    const rowHeight = 92;
    const margin = { top: 18, right: 54, bottom: 52, left: 84 };
    const width = 340;
    const height = margin.top + ranked.length * rowHeight + margin.bottom;

    const svg = root.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", width)
        .attr("height", height)
        .style("display", "block")
        .style("width", "100%")
        .style("height", "auto")
        .style("aspect-ratio", `${width} / ${height}`);

    const x = d3.scaleLinear()
        .domain(domain)
        .range([margin.left, width - margin.right]);
    const step = 100;
    let low = Math.floor(lowest / step) * step;
    let high = Math.ceil(highest / step) * step;
    while(low < domain[0]) low += step;
    while(high > domain[1]) high -= step;
    const ticks = [...new Set([low, baseline, high])].sort((a, b) => a - b);

    svg.append("g")
        .attr("class", "grid")
        .attr("transform", `translate(0, ${height - margin.bottom})`)
        .call(d3.axisBottom(x).tickValues(ticks).tickSize(-(ranked.length * rowHeight)).tickFormat(() => ""))
        .call(grid => {
            grid.select(".domain").remove();
            grid.selectAll("text").remove();
            grid.selectAll("line")
                .attr("stroke", "var(--grid)")
                .attr("stroke-width", 1)
                .attr("stroke-dasharray", "4 4");
        });

    const bars = svg.selectAll("g.bar")
        .data(ranked)
        .join("g")
        .attr("class", "bar")
        .attr("transform", (_, index) => `translate(0, ${margin.top + index * rowHeight + 6})`);

    bars.append("rect")
        .attr("x", d => x(Math.min(domain[0], d.elo)))
        .attr("y", 0)
        .attr("width", d => Math.max(0, x(d.elo) - x(domain[0])))
        .attr("height", 36)
        .attr("rx", 7)
        .attr("fill", d => colors.get(d.algo) ?? "var(--primary)")
        .attr("stroke", "var(--ink)")
        .attr("stroke-width", 2);

    bars.append("text")
        .attr("x", margin.left - 10)
        .attr("y", 24)
        .attr("text-anchor", "end")
        .attr("font-size", 16)
        .attr("fill", "var(--ink)")
        .text(d => d.algo);

    bars.append("text")
        .attr("x", width - 8)
        .attr("y", 24)
        .attr("text-anchor", "end")
        .attr("font-size", 15)
        .attr("fill", "var(--ink)")
        .text(d => shown(d.elo));

    const baselineX = x(baseline);
    svg.append("line")
        .attr("x1", baselineX)
        .attr("x2", baselineX)
        .attr("y1", margin.top)
        .attr("y2", height - margin.bottom)
        .attr("stroke", "var(--muted)")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5 4");

    const axis = svg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0, ${height - margin.bottom})`)
        .call(d3.axisBottom(x).tickValues(ticks).tickFormat(d3.format(",.0f")));

    axis.select(".domain")
        .attr("stroke", "var(--ink)")
        .attr("stroke-width", 3.5)
        .attr("stroke-linecap", "round");
    axis.selectAll(".tick line")
        .attr("stroke", "var(--ink)")
        .attr("stroke-width", 2);
    axis.selectAll(".tick text")
        .attr("font-family", "var(--font-label)")
        .attr("font-size", 16)
        .attr("fill", "var(--ink)");

    svg.append("text")
        .attr("x", (margin.left + width - margin.right) / 2)
        .attr("y", height - 8)
        .attr("text-anchor", "middle")
        .attr("font-size", 18)
        .attr("fill", "var(--ink)")
        .text("Elo");

    const tip = root.append("div").attr("class", "elo-tooltip").style("display", "none");
    bars.on("pointermove", (event: PointerEvent, d) => {
        tip.style("display", null).selectAll("*").remove();
        tip.append("div").attr("class", "elo-tip-name").style("color", colors.get(d.algo) ?? "var(--ink)").text(d.algo);
        tip.append("div").text(full(d.elo));
        const node = tip.node();
        if(!node) return;
        const pad = 14;
        let left = event.clientX + pad;
        let top = event.clientY + pad;
        const bounds = node.getBoundingClientRect();
        if(left + bounds.width > window.innerWidth - 8) left = event.clientX - bounds.width - pad;
        if(top + bounds.height > window.innerHeight - 8) top = event.clientY - bounds.height - pad;
        tip.style("left", `${left}px`).style("top", `${top}px`);
    }).on("pointerleave", () => tip.style("display", "none"));
}
