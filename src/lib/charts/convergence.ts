import * as d3 from "d3";

export interface ExploitRow {
    algorithm: string;
    round: number;
    dt: number;
    exploitability: number;
}

export type ConvergenceX = "round" | "time";

export interface ConvergenceOptions {
    xMode: ConvergenceX;
    hidden?: ReadonlySet<string>;
    onToggle?: (algorithm: string) => void;
    width?: number;
    height?: number;
}

export const algorithmPalette = [
    "var(--primary)",
    "var(--secondary)",
    "var(--accent)",
    "#B96B85",
    "#81965C",
    "#647DA8"
];

function algorithmHash(name: string): number {
    let hash = 2166136261;
    for(let i = 0; i < name.length; i++) hash = Math.imul(hash ^ name.charCodeAt(i), 16777619);
    return hash >>> 0;
}

export function algorithmColors(names: readonly string[]): Map<string, string> {
    const used = new Set<number>();
    const colors = new Map<string, string>();
    const ordered = [...new Set(names)].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    for(const name of ordered) {
        let index = algorithmHash(name) % algorithmPalette.length;
        while(used.has(index)) index = (index + 1) % algorithmPalette.length;
        used.add(index);
        colors.set(name, algorithmPalette[index]);
    }
    return colors;
}

const countFormat = d3.format(",");
const roundTickFormat = d3.format("~s");
const exploitFormat = d3.format(".4~g");
const tickFormat = d3.format(".3~g");
const durationFormat = d3.format(".3~g");

const durationUnits: [number, string][] = [
    [3_600e9, "h"],
    [60e9, "min"],
    [1e9, "s"],
    [1e6, "ms"],
    [1e3, "µs"],
    [1, "ns"]
];

function logTickValues(min: number, max: number, limit = 5): number[] {
    const found: number[] = [];
    const start = Math.floor(Math.log10(min));
    const end = Math.ceil(Math.log10(max));
    for(let exp = start; exp <= end; exp++) {
        for(const multiplier of [1, 2, 5]) {
            const value = multiplier * 10 ** exp;
            if(value >= min * 0.999 && value <= max * 1.001) found.push(value);
        }
    }
    if(found.length <= limit) return found;
    const picked: number[] = [];
    for(let i = 0; i < limit; i++) {
        const value = found[Math.round(i * (found.length - 1) / (limit - 1))];
        if(picked[picked.length - 1] !== value) picked.push(value);
    }
    return picked;
}

export function formatNanoseconds(ns: number): string {
    const sign = ns < 0 ? "-" : "";
    const magnitude = Math.abs(ns);
    for(const [size, unit] of durationUnits) {
        if(magnitude >= size) return `${sign}${durationFormat(magnitude / size)} ${unit}`;
    }
    return `${sign}0 ns`;
}

function plural(count: number, noun: string): string {
    return `${countFormat(count)} ${noun}${count === 1 ? "" : "s"}`;
}

export function drawConvergenceGraph(
    container: HTMLElement,
    rows: ExploitRow[],
    options: ConvergenceOptions
) {
    const {
        xMode,
        hidden = new Set<string>(),
        onToggle,
        width = 600,
        height = 320
    } = options;

    const margin = { top: 16, right: 24, bottom: 56, left: 72 };
    const algorithms: string[] = [];
    const seen = new Set<string>();
    for(const row of rows) {
        if(!seen.has(row.algorithm)) {
            seen.add(row.algorithm);
            algorithms.push(row.algorithm);
        }
    }

    const colors = algorithmColors(algorithms);
    const color = (name: string) => colors.get(name) ?? algorithmPalette[0];
    const xValue = (row: ExploitRow) => xMode === "round" ? row.round : row.dt;
    const xLabel = xMode === "round" ? "Round" : "Elapsed time";

    const root = d3.select(container);
    root.selectAll("*").remove();

    const notes: string[] = [];
    const series = algorithms.map(algorithm => {
        const points = rows
            .filter(row => row.algorithm === algorithm)
            .sort((a, b) => a.round - b.round);

        let zeros = 0;
        let negatives = 0;
        let badX = 0;
        let badNumbers = 0;
        for(const point of points) {
            const x = xValue(point);
            if(!Number.isFinite(point.round) || !Number.isFinite(point.dt) || !Number.isFinite(point.exploitability)) badNumbers++;
            else if(point.exploitability === 0) zeros++;
            else if(point.exploitability < 0) negatives++;
            if(Number.isFinite(x) && x <= 0) badX++;
        }

        if(zeros) notes.push(`${algorithm}: ${plural(zeros, "point")} with zero exploitability. A logarithmic axis cannot show zero, so those points are left off the line.`);
        if(negatives) notes.push(`${algorithm}: ${plural(negatives, "point")} with negative exploitability. Those points are left off the line.`);
        if(badX) notes.push(`${algorithm}: ${plural(badX, "point")} with a non-positive ${xMode === "round" ? "round" : "elapsed time"}. A logarithmic axis cannot show ${badX === 1 ? "it" : "them"}.`);
        if(badNumbers) notes.push(`${algorithm}: ${plural(badNumbers, "row")} did not contain a number and were left off the line.`);

        return { algorithm, points };
    });

    if(notes.length) {
        root.append("div")
            .attr("class", "convergence-warnings")
            .selectAll("p")
            .data(notes)
            .join("p")
            .text(d => d);
    }

    const drawable = (row: ExploitRow) => {
        const x = xValue(row);
        return Number.isFinite(row.exploitability) && row.exploitability > 0 && Number.isFinite(x) && x > 0;
    };

    const visible = series.filter(item => !hidden.has(item.algorithm));
    const plotted = visible.flatMap(item => item.points.filter(drawable));

    const svg = root.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("width", "100%")
        .style("display", "block")
        .style("overflow", "visible");

    if(!plotted.length) {
        const allHidden = algorithms.length > 0 && algorithms.every(name => hidden.has(name));
        svg.append("text")
            .attr("x", width / 2)
            .attr("y", height / 2)
            .attr("text-anchor", "middle")
            .attr("font-family", "var(--font-label)")
            .attr("font-size", 18)
            .attr("fill", "var(--muted)")
            .text(allHidden ? "No algorithms selected." : algorithms.length ? "No points to draw on a logarithmic axis." : "No algorithms in this file.");
    } else {
        const xDomain = d3.extent(plotted, xValue) as [number, number];
        const yDomain = d3.extent(plotted, d => d.exploitability) as [number, number];
        if(xDomain[0] === xDomain[1]) {
            xDomain[0] /= 2;
            xDomain[1] *= 2;
        }
        if(yDomain[0] === yDomain[1]) {
            yDomain[0] /= 2;
            yDomain[1] *= 2;
        }

        const x = d3.scaleLog()
            .domain(xDomain)
            .range([margin.left, width - margin.right]);
        const y = d3.scaleLog()
            .domain(yDomain)
            .range([height - margin.bottom, margin.top]);
        const xTicks = logTickValues(xDomain[0], xDomain[1]);
        const yTicks = logTickValues(yDomain[0], yDomain[1]);

        const plotWidth = width - margin.left - margin.right;
        const plotHeight = height - margin.top - margin.bottom;
        const gridLine = (selection: d3.Selection<SVGGElement, unknown, null, undefined>) => {
            selection.select(".domain").remove();
            selection.selectAll("line")
                .attr("stroke", "var(--grid)")
                .attr("stroke-width", 1)
                .attr("stroke-dasharray", "4 4");
            selection.selectAll("text").remove();
        };

        svg.append("g")
            .attr("class", "grid")
            .attr("transform", `translate(${margin.left}, 0)`)
            .call(d3.axisLeft(y).tickValues(yTicks).tickSize(-plotWidth).tickFormat(() => ""))
            .call(gridLine);

        svg.append("g")
            .attr("class", "grid")
            .attr("transform", `translate(0, ${height - margin.bottom})`)
            .call(d3.axisBottom(x).tickValues(xTicks).tickSize(-plotHeight).tickFormat(() => ""))
            .call(gridLine);

        const line = d3.line<ExploitRow>()
            .defined(drawable)
            .x(d => x(xValue(d)))
            .y(d => y(d.exploitability));

        for(const item of visible) {
            svg.append("path")
                .attr("d", line(item.points))
                .attr("fill", "none")
                .attr("stroke", color(item.algorithm))
                .attr("stroke-width", 3)
                .attr("stroke-linejoin", "round")
                .attr("stroke-linecap", "round");

            const isolated = item.points.filter((point, index, points) => {
                if(!drawable(point)) return false;
                const before = index > 0 && drawable(points[index - 1]);
                const after = index + 1 < points.length && drawable(points[index + 1]);
                return !before && !after;
            });
            svg.append("g")
                .selectAll("circle")
                .data(isolated)
                .join("circle")
                .attr("cx", d => x(xValue(d)))
                .attr("cy", d => y(d.exploitability))
                .attr("r", 4)
                .attr("fill", color(item.algorithm));
        }

        const xAxis = d3.axisBottom(x)
            .tickValues(xTicks)
            .tickFormat(value => xMode === "time" ? formatNanoseconds(Number(value)) : roundTickFormat(Number(value)));
        const yAxis = d3.axisLeft(y)
            .tickValues(yTicks)
            .tickFormat(value => tickFormat(Number(value)));

        svg.append("g")
            .attr("class", "axis")
            .attr("transform", `translate(0, ${height - margin.bottom})`)
            .call(xAxis);
        svg.append("g")
            .attr("class", "axis")
            .attr("transform", `translate(${margin.left}, 0)`)
            .call(yAxis);

        svg.selectAll(".axis .domain")
            .attr("stroke", "var(--ink)")
            .attr("stroke-width", 3.5)
            .attr("stroke-linecap", "round");
        svg.selectAll(".axis .tick line")
            .attr("stroke", "var(--ink)")
            .attr("stroke-width", 2);
        svg.selectAll(".axis .tick text")
            .attr("font-family", "var(--font-label)")
            .attr("font-size", 16)
            .attr("fill", "var(--ink)");

        svg.append("text")
            .attr("x", (margin.left + width - margin.right) / 2)
            .attr("y", height - 8)
            .attr("text-anchor", "middle")
            .attr("font-size", 18)
            .attr("fill", "var(--ink)")
            .text(xLabel);

        svg.append("text")
            .attr("transform", "rotate(-90)")
            .attr("x", -(margin.top + height - margin.bottom) / 2)
            .attr("y", 18)
            .attr("text-anchor", "middle")
            .attr("font-size", 18)
            .attr("fill", "var(--ink)")
            .text("Exploitability");

        const rule = svg.append("line")
            .attr("y1", margin.top)
            .attr("y2", height - margin.bottom)
            .attr("stroke", "var(--muted)")
            .attr("stroke-width", 1.5)
            .attr("stroke-dasharray", "3 4")
            .style("display", "none");

        const tip = root.append("div")
            .attr("class", "convergence-tooltip")
            .style("display", "none");

        svg.append("rect")
            .attr("x", margin.left)
            .attr("y", margin.top)
            .attr("width", plotWidth)
            .attr("height", plotHeight)
            .attr("fill", "transparent")
            .on("pointermove", (event: PointerEvent) => {
                const [mx] = d3.pointer(event, svg.node());
                const target = x.invert(mx);
                rule.attr("x1", mx).attr("x2", mx).style("display", null);

                tip.style("display", null).selectAll("*").remove();
                for(const item of visible) {
                    let nearest: ExploitRow | null = null;
                    let nearestDist = Infinity;
                    for(const point of item.points) {
                        if(!drawable(point)) continue;
                        const dist = Math.abs(Math.log(xValue(point)) - Math.log(target));
                        if(dist < nearestDist) {
                            nearest = point;
                            nearestDist = dist;
                        }
                    }
                    if(!nearest) continue;
                    const block = tip.append("div").attr("class", "convergence-tip-algo");
                    block.append("div")
                        .attr("class", "convergence-tip-name")
                        .style("color", color(item.algorithm))
                        .text(item.algorithm);
                    block.append("div").text(`Round ${countFormat(nearest.round)}`);
                    block.append("div").text(formatNanoseconds(nearest.dt));
                    block.append("div").text(exploitFormat(nearest.exploitability));
                }

                const tipNode = tip.node();
                if(!tipNode) return;
                const pad = 14;
                let left = event.clientX + pad;
                let top = event.clientY + pad;
                const bounds = tipNode.getBoundingClientRect();
                if(left + bounds.width > window.innerWidth - 8) left = event.clientX - bounds.width - pad;
                if(top + bounds.height > window.innerHeight - 8) top = event.clientY - bounds.height - pad;
                tip.style("left", `${left}px`).style("top", `${top}px`);
            })
            .on("pointerleave", () => {
                rule.style("display", "none");
                tip.style("display", "none");
            });
    }

    const legend = root.append("div").attr("class", "convergence-legend");
    const items = legend.selectAll("button")
        .data(algorithms)
        .join("button")
        .attr("type", "button")
        .attr("class", "convergence-legend-item")
        .classed("is-off", name => hidden.has(name))
        .attr("aria-pressed", name => String(!hidden.has(name)))
        .on("click", (_event, name) => onToggle?.(name));

    items.append("span")
        .attr("class", "convergence-legend-swatch")
        .style("background-color", name => hidden.has(name) ? "transparent" : color(name));
    items.append("span")
        .text(name => name);
}
